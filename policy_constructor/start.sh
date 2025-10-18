#!/bin/bash

# Скрипт запуска приложения

echo "Запуск приложения 'Конструктор учётных политик'..."

# Проверка Python
if ! command -v python3 &> /dev/null; then
    echo "Ошибка: Python 3 не найден"
    exit 1
fi

# Установка зависимостей
echo "Проверка зависимостей..."
python3 -m pip install -q -r requirements.txt

# Запуск приложения
echo "Запуск сервера на http://localhost:5000"
echo "Нажмите Ctrl+C для остановки"
echo ""
python3 src/main.py
