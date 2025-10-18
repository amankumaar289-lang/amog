from flask import Blueprint, request, jsonify
from src.models.database import db, User, AuditLog
from src.utils.auth import hash_password, verify_password, generate_token, token_required

auth_bp = Blueprint('auth', __name__)

@auth_bp.route('/register', methods=['POST'])
def register():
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
    
    # Аудит
    audit = AuditLog(
        user_id=user.id,
        action='USER_REGISTERED',
        entity_type='user',
        entity_id=user.id,
        ip_address=request.remote_addr,
        user_agent=request.headers.get('User-Agent')
    )
    db.session.add(audit)
    db.session.commit()
    
    return jsonify({
        'message': 'User registered successfully',
        'user_id': user.id
    }), 201

@auth_bp.route('/login', methods=['POST'])
def login():
    data = request.get_json()
    
    user = User.query.filter_by(email=data['email']).first()
    
    if not user or not verify_password(data['password'], user.password_hash):
        return jsonify({'error': 'Invalid credentials'}), 401
    
    if not user.is_active:
        return jsonify({'error': 'User is inactive'}), 401
    
    token = generate_token(user.id, user.role)
    
    # Аудит
    audit = AuditLog(
        user_id=user.id,
        action='USER_LOGIN',
        entity_type='user',
        entity_id=user.id,
        ip_address=request.remote_addr,
        user_agent=request.headers.get('User-Agent')
    )
    db.session.add(audit)
    db.session.commit()
    
    return jsonify({
        'token': token,
        'user': {
            'id': user.id,
            'email': user.email,
            'role': user.role,
            'full_name': user.full_name,
            'organization_id': user.organization_id
        }
    }), 200

@auth_bp.route('/me', methods=['GET'])
@token_required
def get_current_user(token_data):
    user = User.query.get(token_data['user_id'])
    
    if not user:
        return jsonify({'error': 'User not found'}), 404
    
    response = {
        'id': user.id,
        'email': user.email,
        'role': user.role,
        'full_name': user.full_name,
        'organization_id': user.organization_id
    }
    
    if user.organization:
        response['organization'] = {
            'id': user.organization.id,
            'name': user.organization.name,
            'inn': user.organization.inn,
            'industry': user.organization.industry,
            'accounting_type': user.organization.accounting_type
        }
    
    return jsonify(response), 200

