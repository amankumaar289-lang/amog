#!/usr/bin/env python3
"""
Комплексный тест всего функционала приложения
"""

import sys
sys.path.insert(0, '/home/appuser/work')

from src.main import app
import json

def test_authentication():
    """Тест авторизации"""
    print("=" * 50)
    print("ТЕСТ: Авторизация")
    print("=" * 50)
    
    with app.test_client() as client:
        # Тест логина админа
        response = client.post('/api/auth/login',
                              data=json.dumps({'email': 'admin@system.ru', 'password': 'password123'}),
                              content_type='application/json')
        assert response.status_code == 200, "Login failed"
        data = json.loads(response.data)
        assert 'token' in data, "Token not received"
        print("✓ Логин админа успешен")
        
        # Тест логина бухгалтера
        response = client.post('/api/auth/login',
                              data=json.dumps({'email': 'accountant@school1234.ru', 'password': 'password123'}),
                              content_type='application/json')
        assert response.status_code == 200, "Accountant login failed"
        print("✓ Логин бухгалтера успешен")
        
        # Тест логина руководителя
        response = client.post('/api/auth/login',
                              data=json.dumps({'email': 'manager@school1234.ru', 'password': 'password123'}),
                              content_type='application/json')
        assert response.status_code == 200, "Manager login failed"
        print("✓ Логин руководителя успешен")
        
    print("\nВсе тесты авторизации пройдены!\n")

def test_blocks():
    """Тест работы с блоками"""
    print("=" * 50)
    print("ТЕСТ: Работа с блоками")
    print("=" * 50)
    
    with app.test_client() as client:
        # Логин
        response = client.post('/api/auth/login',
                              data=json.dumps({'email': 'admin@system.ru', 'password': 'password123'}),
                              content_type='application/json')
        token = json.loads(response.data)['token']
        
        # Получение списка блоков
        response = client.get('/api/blocks',
                             headers={'Authorization': f'Bearer {token}'})
        assert response.status_code == 200, "Get blocks failed"
        data = json.loads(response.data)
        assert len(data['blocks']) > 0, "No blocks found"
        print(f"✓ Получено блоков: {len(data['blocks'])}")
        
        # Создание блока
        new_block = {
            'block_number': '99',
            'title': 'Тестовый блок',
            'content': 'Содержание тестового блока',
            'section': 'Тест',
            'subsection': None,
            'industry': 'all',
            'accounting_type': 'all',
            'status': 'draft'
        }
        response = client.post('/api/blocks',
                              data=json.dumps(new_block),
                              content_type='application/json',
                              headers={'Authorization': f'Bearer {token}'})
        assert response.status_code == 201, "Create block failed"
        block_id = json.loads(response.data)['block_id']
        print(f"✓ Блок создан с ID: {block_id}")
        
        # Обновление блока
        update_data = {'title': 'Обновленный блок', 'status': 'approved'}
        response = client.put(f'/api/blocks/{block_id}',
                             data=json.dumps(update_data),
                             content_type='application/json',
                             headers={'Authorization': f'Bearer {token}'})
        assert response.status_code == 200, "Update block failed"
        print(f"✓ Блок обновлен")
        
        # Удаление блока
        response = client.delete(f'/api/blocks/{block_id}',
                                headers={'Authorization': f'Bearer {token}'})
        assert response.status_code == 200, "Delete block failed"
        print(f"✓ Блок удален")
        
    print("\nВсе тесты блоков пройдены!\n")

def test_auto_select():
    """Тест автоподбора блоков"""
    print("=" * 50)
    print("ТЕСТ: Автоподбор блоков")
    print("=" * 50)
    
    with app.test_client() as client:
        # Логин бухгалтера
        response = client.post('/api/auth/login',
                              data=json.dumps({'email': 'accountant@school1234.ru', 'password': 'password123'}),
                              content_type='application/json')
        token = json.loads(response.data)['token']
        
        # Автоподбор
        response = client.post('/api/blocks/auto-select',
                              data=json.dumps({}),
                              content_type='application/json',
                              headers={'Authorization': f'Bearer {token}'})
        assert response.status_code == 200, "Auto-select failed"
        data = json.loads(response.data)
        assert len(data['blocks']) > 0, "No blocks auto-selected"
        print(f"✓ Автоподбор выполнен: {len(data['blocks'])} блоков")
        
    print("\nТест автоподбора пройден!\n")

def test_policies():
    """Тест работы с политиками"""
    print("=" * 50)
    print("ТЕСТ: Работа с учётными политиками")
    print("=" * 50)
    
    with app.test_client() as client:
        # Логин бухгалтера
        response = client.post('/api/auth/login',
                              data=json.dumps({'email': 'accountant@school1234.ru', 'password': 'password123'}),
                              content_type='application/json')
        token_accountant = json.loads(response.data)['token']
        
        # Автоподбор блоков
        response = client.post('/api/blocks/auto-select',
                              data=json.dumps({}),
                              content_type='application/json',
                              headers={'Authorization': f'Bearer {token_accountant}'})
        blocks = json.loads(response.data)['blocks']
        block_ids = [b['id'] for b in blocks[:5]]
        
        # Создание политики
        response = client.post('/api/policies',
                              data=json.dumps({'title': 'Тестовая политика', 'block_ids': block_ids}),
                              content_type='application/json',
                              headers={'Authorization': f'Bearer {token_accountant}'})
        assert response.status_code == 201, "Create policy failed"
        policy_id = json.loads(response.data)['policy_id']
        print(f"✓ Политика создана с ID: {policy_id}")
        
        # Логин руководителя
        response = client.post('/api/auth/login',
                              data=json.dumps({'email': 'manager@school1234.ru', 'password': 'password123'}),
                              content_type='application/json')
        token_manager = json.loads(response.data)['token']
        
        # Утверждение политики
        response = client.post(f'/api/policies/{policy_id}/approve',
                              headers={'Authorization': f'Bearer {token_manager}'})
        assert response.status_code == 200, "Approve policy failed"
        print(f"✓ Политика утверждена")
        
        # Скачивание политики
        response = client.get(f'/api/policies/{policy_id}/download',
                             headers={'Authorization': f'Bearer {token_manager}'})
        assert response.status_code == 200, "Download policy failed"
        assert len(response.data) > 0, "Empty document"
        print(f"✓ Документ сгенерирован ({len(response.data)} байт)")
        
    print("\nВсе тесты политик пройдены!\n")

def test_audit_log():
    """Тест журнала аудита"""
    print("=" * 50)
    print("ТЕСТ: Журнал аудита")
    print("=" * 50)
    
    with app.test_client() as client:
        # Логин админа
        response = client.post('/api/auth/login',
                              data=json.dumps({'email': 'admin@system.ru', 'password': 'password123'}),
                              content_type='application/json')
        token = json.loads(response.data)['token']
        
        # Получение журнала
        response = client.get('/api/admin/audit-log',
                             headers={'Authorization': f'Bearer {token}'})
        assert response.status_code == 200, "Get audit log failed"
        data = json.loads(response.data)
        assert data['total'] > 0, "No audit logs"
        print(f"✓ Журнал аудита получен: {data['total']} записей")
        
    print("\nТест журнала аудита пройден!\n")

def test_organizations():
    """Тест работы с организациями"""
    print("=" * 50)
    print("ТЕСТ: Работа с организациями")
    print("=" * 50)
    
    with app.test_client() as client:
        # Логин админа
        response = client.post('/api/auth/login',
                              data=json.dumps({'email': 'admin@system.ru', 'password': 'password123'}),
                              content_type='application/json')
        token = json.loads(response.data)['token']
        
        # Получение списка организаций
        response = client.get('/api/admin/organizations',
                             headers={'Authorization': f'Bearer {token}'})
        assert response.status_code == 200, "Get organizations failed"
        data = json.loads(response.data)
        assert len(data['organizations']) >= 3, "Not enough organizations"
        print(f"✓ Получено организаций: {len(data['organizations'])}")
        
    print("\nТест организаций пройден!\n")

if __name__ == '__main__':
    print("\n" + "=" * 50)
    print("КОМПЛЕКСНОЕ ТЕСТИРОВАНИЕ ПРИЛОЖЕНИЯ")
    print("=" * 50 + "\n")
    
    try:
        test_authentication()
        test_blocks()
        test_auto_select()
        test_policies()
        test_audit_log()
        test_organizations()
        
        print("\n" + "=" * 50)
        print("✅ ВСЕ ТЕСТЫ УСПЕШНО ПРОЙДЕНЫ!")
        print("=" * 50 + "\n")
        
    except AssertionError as e:
        print(f"\n❌ ОШИБКА ТЕСТА: {e}\n")
        sys.exit(1)
    except Exception as e:
        print(f"\n❌ НЕОЖИДАННАЯ ОШИБКА: {e}\n")
        sys.exit(1)
