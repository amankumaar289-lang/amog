from flask import Blueprint, request, jsonify, send_file
from src.models.database import db, Policy, PolicyBlock, Block, User, Organization, AuditLog
from src.utils.auth import token_required, role_required
from src.utils.docx_parser import create_policy_document
from datetime import datetime
import os

policies_bp = Blueprint('policies', __name__)

@policies_bp.route('/policies', methods=['GET'])
@token_required
def get_policies(token_data):
    page = request.args.get('page', 1, type=int)
    per_page = request.args.get('per_page', 20, type=int)
    
    user = User.query.get(token_data['user_id'])
    
    query = Policy.query
    
    # Фильтр по организации для не-админов
    if user.role != 'admin':
        query = query.filter(Policy.organization_id == user.organization_id)
    
    pagination = query.order_by(Policy.created_at.desc()).paginate(page=page, per_page=per_page, error_out=False)
    
    policies = [{
        'id': policy.id,
        'title': policy.title,
        'status': policy.status,
        'organization_id': policy.organization_id,
        'organization_name': policy.organization.name if policy.organization else None,
        'created_by': policy.creator.full_name if policy.creator else None,
        'approved_by': policy.approver.full_name if policy.approver else None,
        'created_at': policy.created_at.isoformat() if policy.created_at else None,
        'approved_at': policy.approved_at.isoformat() if policy.approved_at else None
    } for policy in pagination.items]
    
    return jsonify({
        'policies': policies,
        'total': pagination.total,
        'pages': pagination.pages,
        'current_page': page
    }), 200

@policies_bp.route('/policies/<int:policy_id>', methods=['GET'])
@token_required
def get_policy(token_data, policy_id):
    policy = Policy.query.get_or_404(policy_id)
    
    user = User.query.get(token_data['user_id'])
    if user.role != 'admin' and policy.organization_id != user.organization_id:
        return jsonify({'error': 'Access denied'}), 403
    
    policy_blocks = PolicyBlock.query.filter_by(policy_id=policy_id).order_by(PolicyBlock.order_number).all()
    
    blocks = [{
        'id': pb.block.id,
        'block_number': pb.block.block_number,
        'title': pb.block.title,
        'content': pb.block.content,
        'order_number': pb.order_number
    } for pb in policy_blocks]
    
    return jsonify({
        'id': policy.id,
        'title': policy.title,
        'status': policy.status,
        'organization_id': policy.organization_id,
        'organization_name': policy.organization.name if policy.organization else None,
        'blocks': blocks,
        'created_at': policy.created_at.isoformat() if policy.created_at else None
    }), 200

@policies_bp.route('/policies', methods=['POST'])
@token_required
@role_required('accountant', 'admin')
def create_policy(token_data):
    data = request.get_json()
    
    user = User.query.get(token_data['user_id'])
    
    # Определяем organization_id
    organization_id = data.get('organization_id')
    if not organization_id:
        if user.organization_id:
            organization_id = user.organization_id
        else:
            # Если у админа нет организации, требуем ее указать
            if not organization_id:
                return jsonify({'error': 'organization_id is required for admin users'}), 400
    
    policy = Policy(
        title=data['title'],
        organization_id=organization_id,
        created_by=token_data['user_id'],
        status='draft'
    )
    
    db.session.add(policy)
    db.session.flush()
    
    # Добавить блоки
    for idx, block_id in enumerate(data.get('block_ids', []), 1):
        policy_block = PolicyBlock(
            policy_id=policy.id,
            block_id=block_id,
            order_number=idx
        )
        db.session.add(policy_block)
    
    db.session.commit()
    
    # Аудит
    audit = AuditLog(
        user_id=token_data['user_id'],
        action='POLICY_CREATED',
        entity_type='policy',
        entity_id=policy.id,
        details={'title': policy.title},
        ip_address=request.remote_addr,
        user_agent=request.headers.get('User-Agent')
    )
    db.session.add(audit)
    db.session.commit()
    
    return jsonify({'message': 'Policy created', 'policy_id': policy.id}), 201

@policies_bp.route('/policies/<int:policy_id>/approve', methods=['POST'])
@token_required
@role_required('manager', 'admin')
def approve_policy(token_data, policy_id):
    policy = Policy.query.get_or_404(policy_id)
    
    user = User.query.get(token_data['user_id'])
    if user.role != 'admin' and policy.organization_id != user.organization_id:
        return jsonify({'error': 'Access denied'}), 403
    
    policy.status = 'approved'
    policy.approved_by = token_data['user_id']
    policy.approved_at = datetime.utcnow()
    
    db.session.commit()
    
    # Аудит
    audit = AuditLog(
        user_id=token_data['user_id'],
        action='POLICY_APPROVED',
        entity_type='policy',
        entity_id=policy.id,
        ip_address=request.remote_addr,
        user_agent=request.headers.get('User-Agent')
    )
    db.session.add(audit)
    db.session.commit()
    
    return jsonify({'message': 'Policy approved'}), 200

@policies_bp.route('/policies/<int:policy_id>/download', methods=['GET'])
@token_required
def download_policy(token_data, policy_id):
    policy = Policy.query.get_or_404(policy_id)
    
    user = User.query.get(token_data['user_id'])
    if user.role != 'admin' and policy.organization_id != user.organization_id:
        return jsonify({'error': 'Access denied'}), 403
    
    organization = Organization.query.get(policy.organization_id)
    policy_blocks = PolicyBlock.query.filter_by(policy_id=policy_id).order_by(PolicyBlock.order_number).all()
    
    blocks_data = [{
        'block_number': pb.block.block_number,
        'title': pb.block.title,
        'content': pb.block.content
    } for pb in policy_blocks]
    
    policy_data = {
        'title': policy.title,
        'organization_name': organization.name,
        'organization_inn': organization.inn,
        'date': datetime.now().strftime('%d.%m.%Y')
    }
    
    # Создать документ
    output_dir = os.path.join(os.path.dirname(os.path.dirname(os.path.dirname(__file__))), 'downloads')
    os.makedirs(output_dir, exist_ok=True)
    output_path = os.path.join(output_dir, f'policy_{policy_id}.docx')
    
    create_policy_document(policy_data, blocks_data, output_path)
    
    # Аудит
    audit = AuditLog(
        user_id=token_data['user_id'],
        action='POLICY_DOWNLOADED',
        entity_type='policy',
        entity_id=policy.id,
        ip_address=request.remote_addr,
        user_agent=request.headers.get('User-Agent')
    )
    db.session.add(audit)
    db.session.commit()
    
    return send_file(output_path, as_attachment=True, download_name=f'{policy.title}.docx')

@policies_bp.route('/policies/<int:policy_id>', methods=['DELETE'])
@token_required
@role_required('accountant', 'admin')
def delete_policy(token_data, policy_id):
    policy = Policy.query.get_or_404(policy_id)
    
    user = User.query.get(token_data['user_id'])
    if user.role != 'admin' and policy.organization_id != user.organization_id:
        return jsonify({'error': 'Access denied'}), 403
    
    audit = AuditLog(
        user_id=token_data['user_id'],
        action='POLICY_DELETED',
        entity_type='policy',
        entity_id=policy.id,
        details={'title': policy.title},
        ip_address=request.remote_addr,
        user_agent=request.headers.get('User-Agent')
    )
    db.session.add(audit)
    
    db.session.delete(policy)
    db.session.commit()
    
    return jsonify({'message': 'Policy deleted'}), 200
