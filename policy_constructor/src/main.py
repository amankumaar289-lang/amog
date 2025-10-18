import os
import sys
# DON'T CHANGE THIS !!!
sys.path.insert(0, os.path.dirname(os.path.dirname(__file__)))

from flask import Flask, send_from_directory
from flask_cors import CORS
from src.models.database import db
from src.routes.auth import auth_bp
from src.routes.blocks import blocks_bp
from src.routes.policies import policies_bp
from src.routes.admin import admin_bp

app = Flask(__name__, static_folder=os.path.join(os.path.dirname(__file__), 'static'))
app.config['SECRET_KEY'] = 'asdf#FGSgvasgf$5$WGT'
app.config['MAX_CONTENT_LENGTH'] = 16 * 1024 * 1024  # 16MB max file size

CORS(app)

# Register blueprints
app.register_blueprint(auth_bp, url_prefix='/api/auth')
app.register_blueprint(blocks_bp, url_prefix='/api')
app.register_blueprint(policies_bp, url_prefix='/api')
app.register_blueprint(admin_bp, url_prefix='/api/admin')

# Database configuration
app.config['SQLALCHEMY_DATABASE_URI'] = f"sqlite:///{os.path.join(os.path.dirname(__file__), 'database', 'app.db')}"
app.config['SQLALCHEMY_TRACK_MODIFICATIONS'] = False
db.init_app(app)

with app.app_context():
    db.create_all()
    
    # Создать тестовые данные
    from src.models.database import Organization, User, Block
    from src.utils.auth import hash_password
    
    if Organization.query.count() == 0:
        # Организации
        org1 = Organization(name='ГБОУ Школа №1234', inn='770123456789', kpp='771001001', industry='education', accounting_type='budget')
        org2 = Organization(name='ГБУЗ Городская больница №5', inn='770234567890', kpp='772002001', industry='healthcare', accounting_type='budget')
        org3 = Organization(name='Департамент образования города Москвы', inn='770345678901', kpp='773003001', industry='all', accounting_type='budget')
        
        db.session.add_all([org1, org2, org3])
        db.session.flush()
        
        # Пользователи
        admin = User(email='admin@system.ru', password_hash=hash_password('password123'), role='admin', full_name='Администратор Системы')
        accountant = User(email='accountant@school1234.ru', password_hash=hash_password('password123'), role='accountant', organization_id=org1.id, full_name='Иванова Мария Петровна')
        manager = User(email='manager@school1234.ru', password_hash=hash_password('password123'), role='manager', organization_id=org1.id, full_name='Петров Иван Сергеевич')
        
        db.session.add_all([admin, accountant, manager])
        db.session.flush()
        
        # Блоки
        blocks_data = [
            ('1', 'Общие положения', 'Настоящая учетная политика разработана в соответствии с требованиями законодательства Российской Федерации.', 'Общие положения', None, 'all', 'all'),
            ('1.1', 'Нормативное регулирование', 'Учетная политика разработана в соответствии с Федеральным законом №402-ФЗ "О бухгалтерском учете".', 'Общие положения', 'Нормативное регулирование', 'all', 'all'),
            ('1.2', 'Ответственность', 'Ответственность за организацию бухгалтерского учета несет руководитель учреждения.', 'Общие положения', 'Ответственность', 'all', 'all'),
            ('2', 'Учет основных средств', 'Основные средства принимаются к учету по первоначальной стоимости.', 'Учет активов', 'Основные средства', 'all', 'budget'),
            ('2.1', 'Амортизация основных средств', 'Амортизация основных средств начисляется линейным методом.', 'Учет активов', 'Основные средства', 'all', 'budget'),
            ('3', 'Учет материальных запасов', 'Материальные запасы учитываются по фактической стоимости приобретения.', 'Учет активов', 'Материальные запасы', 'all', 'budget'),
            ('4', 'Учет медицинских расходов', 'Расходы на медикаменты и медицинское оборудование учитываются отдельно.', 'Учет расходов', 'Медицинские расходы', 'healthcare', 'budget'),
            ('5', 'Учет образовательных расходов', 'Расходы на учебные материалы и оборудование учитываются по статьям бюджетной классификации.', 'Учет расходов', 'Образовательные расходы', 'education', 'budget'),
            ('6', 'Инвентаризация', 'Инвентаризация проводится ежегодно перед составлением годовой отчетности.', 'Контроль', 'Инвентаризация', 'all', 'all'),
            ('7', 'Документооборот', 'Первичные учетные документы принимаются к учету при наличии обязательных реквизитов.', 'Организация учета', 'Документооборот', 'all', 'all'),
        ]
        
        for block_data in blocks_data:
            block = Block(
                block_number=block_data[0],
                title=block_data[1],
                content=block_data[2],
                section=block_data[3],
                subsection=block_data[4],
                industry=block_data[5],
                accounting_type=block_data[6],
                status='approved',
                created_by=admin.id
            )
            db.session.add(block)
        
        db.session.commit()

@app.route('/', defaults={'path': ''})
@app.route('/<path:path>')
def serve(path):
    static_folder_path = app.static_folder
    if static_folder_path is None:
            return "Static folder not configured", 404

    if path != "" and os.path.exists(os.path.join(static_folder_path, path)):
        return send_from_directory(static_folder_path, path)
    else:
        index_path = os.path.join(static_folder_path, 'index.html')
        if os.path.exists(index_path):
            return send_from_directory(static_folder_path, 'index.html')
        else:
            return "index.html not found", 404


if __name__ == '__main__':
    app.run(host='0.0.0.0', port=5000, debug=True)

