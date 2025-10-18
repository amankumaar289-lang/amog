#!/usr/bin/env python3
"""
Тестовый скрипт для проверки функционала управления организациями и пользователями
"""

import sys
import os
sys.path.insert(0, os.path.dirname(__file__))

from src.models.database import db, Organization, User
from src.main import app

def test_organizations_and_users():
    """Тестирование разделов Организации и Пользователи"""
    
    with app.app_context():
        print("=" * 60)
        print("ТЕСТ: Управление организациями и пользователями")
        print("=" * 60)
        
        # 1. Проверка загрузки организаций
        print("\n1. Проверка списка организаций:")
        organizations = Organization.query.all()
        print(f"   ✓ Найдено организаций: {len(organizations)}")
        for org in organizations:
            print(f"     - {org.name} (ИНН: {org.inn}, Отрасль: {org.industry})")
        
        # 2. Проверка создания организации
        print("\n2. Создание новой тестовой организации:")
        test_org = Organization(
            name="Тестовая организация",
            inn="7777777777",
            kpp="777777777",
            industry="education",
            accounting_type="budget"
        )
        db.session.add(test_org)
        db.session.commit()
        print(f"   ✓ Организация создана: ID={test_org.id}, Название={test_org.name}")
        
        # 3. Проверка обновления организации
        print("\n3. Обновление организации:")
        test_org.name = "Обновленная тестовая организация"
        db.session.commit()
        print(f"   ✓ Организация обновлена: {test_org.name}")
        
        # 4. Проверка загрузки пользователей
        print("\n4. Проверка списка пользователей:")
        users = User.query.all()
        print(f"   ✓ Найдено пользователей: {len(users)}")
        for user in users:
            org_name = user.organization.name if user.organization else "Без организации"
            status = "Активен" if user.is_active else "Неактивен"
            print(f"     - {user.email} ({user.role}) - {org_name} [{status}]")
        
        # 5. Проверка создания пользователя
        print("\n5. Создание нового тестового пользователя:")
        from src.utils.auth import hash_password
        test_user = User(
            email="test@example.com",
            password_hash=hash_password("testpass123"),
            role="accountant",
            organization_id=test_org.id,
            full_name="Тестовый Пользователь",
            is_active=True
        )
        db.session.add(test_user)
        db.session.commit()
        print(f"   ✓ Пользователь создан: {test_user.email} (ID={test_user.id})")
        
        # 6. Проверка обновления пользователя
        print("\n6. Обновление пользователя:")
        test_user.full_name = "Обновленный Тестовый Пользователь"
        test_user.role = "manager"
        db.session.commit()
        print(f"   ✓ Пользователь обновлен: {test_user.full_name} (Роль: {test_user.role})")
        
        # 7. Проверка изменения статуса
        print("\n7. Изменение статуса пользователя:")
        test_user.is_active = False
        db.session.commit()
        print(f"   ✓ Статус изменен: {'Активен' if test_user.is_active else 'Неактивен'}")
        
        # 8. Очистка тестовых данных
        print("\n8. Очистка тестовых данных:")
        db.session.delete(test_user)
        db.session.delete(test_org)
        db.session.commit()
        print("   ✓ Тестовые данные удалены")
        
        print("\n" + "=" * 60)
        print("✓ ВСЕ ТЕСТЫ ПРОЙДЕНЫ УСПЕШНО!")
        print("=" * 60)
        print("\nРекомендации:")
        print("1. Откройте http://localhost:5000 в браузере")
        print("2. Войдите как admin@system.ru / password123")
        print("3. Перейдите в раздел 'Организации'")
        print("4. Проверьте создание, редактирование, удаление")
        print("5. Перейдите в раздел 'Пользователи'")
        print("6. Проверьте фильтры, создание, редактирование, статус")

if __name__ == '__main__':
    test_organizations_and_users()
