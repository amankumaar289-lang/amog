from flask import Blueprint, request, jsonify
from src.models.database import db, Organization, User, AuditLog
from src.utils.auth import token_required, role_required, hash_password

admin_bp = Blueprint('admin', __name__)

@admin_bp.route('/organizations', methods=['GET'])
@token_required
@role_required('admin')
def get_organizations(token_data):
    organizations = Organization.query.all()
    
    result = [{
        'id': org.id,
        'name': org.name,
        'inn': org.inn,
        'kpp': org.kpp,
        'industry': org.industry,
        'accounting_type': org.accounting_type
    } for org in organizations]
    
    return jsonify({'organizations': result}), 200

@admin_bp.route('/organizations', methods=['POST'])
@token_required
@role_required('admin')
def create_organization(token_data):
    data = request.get_json()
    
    organization = Organization(
        name=data['name'],
        inn=data['inn'],
        kpp=data.get('kpp'),
        industry=data['industry'],
        accounting_type=data['accounting_type']
    )
    
    db.session.add(organization)
    db.session.commit()
    
    audit = AuditLog(
        user_id=token_data['user_id'],
        action='ORGANIZATION_CREATED',
        entity_type='organization',
        entity_id=organization.id,
        details={'name': organization.name},
        ip_address=request.remote_addr,
        user_agent=request.headers.get('User-Agent')
    )
    db.session.add(audit)
    db.session.commit()
    
    return jsonify({'message': 'Organization created', 'organization_id': organization.id}), 201

@admin_bp.route('/organizations/<int:org_id>', methods=['PUT'])
@token_required
@role_required('admin')
def update_organization(token_data, org_id):
    organization = Organization.query.get_or_404(org_id)
    data = request.get_json()
    
    organization.name = data.get('name', organization.name)
    organization.inn = data.get('inn', organization.inn)
    organization.kpp = data.get('kpp', organization.kpp)
    organization.industry = data.get('industry', organization.industry)
    organization.accounting_type = data.get('accounting_type', organization.accounting_type)
    
    db.session.commit()
    
    audit = AuditLog(
        user_id=token_data['user_id'],
        action='ORGANIZATION_UPDATED',
        entity_type='organization',
        entity_id=organization.id,
        details={'name': organization.name},
        ip_address=request.remote_addr,
        user_agent=request.headers.get('User-Agent')
    )
    db.session.add(audit)
    db.session.commit()
    
    return jsonify({'message': 'Organization updated'}), 200

@admin_bp.route('/organizations/<int:org_id>', methods=['DELETE'])
@token_required
@role_required('admin')
def delete_organization(token_data, org_id):
    organization = Organization.query.get_or_404(org_id)
    
    # Check if organization has users
    if organization.users:
        return jsonify({'error': 'Cannot delete organization with active users'}), 400
    
    org_name = organization.name
    db.session.delete(organization)
    db.session.commit()
    
    audit = AuditLog(
        user_id=token_data['user_id'],
        action='ORGANIZATION_DELETED',
        entity_type='organization',
        entity_id=org_id,
        details={'name': org_name},
        ip_address=request.remote_addr,
        user_agent=request.headers.get('User-Agent')
    )
    db.session.add(audit)
    db.session.commit()
    
    return jsonify({'message': 'Organization deleted'}), 200

@admin_bp.route('/audit-log', methods=['GET'])
@token_required
@role_required('admin')
def get_audit_log(token_data):
    page = request.args.get('page', 1, type=int)
    per_page = request.args.get('per_page', 30, type=int)
    
    pagination = AuditLog.query.order_by(AuditLog.created_at.desc()).paginate(page=page, per_page=per_page, error_out=False)
    
    logs = [{
        'id': log.id,
        'user_id': log.user_id,
        'user_email': log.user.email if log.user else None,
        'action': log.action,
        'entity_type': log.entity_type,
        'entity_id': log.entity_id,
        'details': log.details,
        'ip_address': log.ip_address,
        'created_at': log.created_at.isoformat() if log.created_at else None
    } for log in pagination.items]
    
    return jsonify({
        'logs': logs,
        'total': pagination.total,
        'pages': pagination.pages,
        'current_page': page
    }), 200

@admin_bp.route('/users', methods=['GET'])
@token_required
@role_required('admin')
def get_users(token_data):
    users = User.query.all()
    
    result = [{
        'id': user.id,
        'email': user.email,
        'role': user.role,
        'full_name': user.full_name,
        'organization_id': user.organization_id,
        'organization_name': user.organization.name if user.organization else None,
        'is_active': user.is_active
    } for user in users]
    
    return jsonify({'users': result}), 200

@admin_bp.route('/users', methods=['POST'])
@token_required
@role_required('admin')
def create_user(token_data):
    data = request.get_json()
    
    if User.query.filter_by(email=data['email']).first():
        return jsonify({'error': 'Email already exists'}), 400
    
    user = User(
        email=data['email'],
        password_hash=hash_password(data['password']),
        role=data['role'],
        organization_id=data.get('organization_id'),
        full_name=data.get('full_name')
    )
    
    db.session.add(user)
    db.session.commit()
    
    audit = AuditLog(
        user_id=token_data['user_id'],
        action='USER_CREATED',
        entity_type='user',
        entity_id=user.id,
        details={'email': user.email, 'role': user.role},
        ip_address=request.remote_addr,
        user_agent=request.headers.get('User-Agent')
    )
    db.session.add(audit)
    db.session.commit()
    
    return jsonify({'message': 'User created', 'user_id': user.id}), 201

@admin_bp.route('/users/<int:user_id>', methods=['PUT'])
@token_required
@role_required('admin')
def update_user(token_data, user_id):
    user = User.query.get_or_404(user_id)
    data = request.get_json()
    
    # Check if email is being changed and if it already exists
    if 'email' in data and data['email'] != user.email:
        if User.query.filter_by(email=data['email']).first():
            return jsonify({'error': 'Email already exists'}), 400
        user.email = data['email']
    
    if 'password' in data and data['password']:
        user.password_hash = hash_password(data['password'])
    
    if 'full_name' in data:
        user.full_name = data['full_name']
    
    if 'role' in data:
        user.role = data['role']
    
    if 'organization_id' in data:
        user.organization_id = data['organization_id']
    
    db.session.commit()
    
    audit = AuditLog(
        user_id=token_data['user_id'],
        action='USER_UPDATED',
        entity_type='user',
        entity_id=user.id,
        details={'email': user.email, 'role': user.role},
        ip_address=request.remote_addr,
        user_agent=request.headers.get('User-Agent')
    )
    db.session.add(audit)
    db.session.commit()
    
    return jsonify({'message': 'User updated'}), 200

@admin_bp.route('/users/<int:user_id>/status', methods=['PATCH'])
@token_required
@role_required('admin')
def toggle_user_status(token_data, user_id):
    user = User.query.get_or_404(user_id)
    
    # Prevent admin from deactivating themselves
    if user.id == token_data['user_id']:
        return jsonify({'error': 'Cannot deactivate your own account'}), 400
    
    user.is_active = not user.is_active
    db.session.commit()
    
    action = 'USER_ACTIVATED' if user.is_active else 'USER_DEACTIVATED'
    audit = AuditLog(
        user_id=token_data['user_id'],
        action=action,
        entity_type='user',
        entity_id=user.id,
        details={'email': user.email, 'is_active': user.is_active},
        ip_address=request.remote_addr,
        user_agent=request.headers.get('User-Agent')
    )
    db.session.add(audit)
    db.session.commit()
    
    return jsonify({'message': 'User status updated', 'is_active': user.is_active}), 200

