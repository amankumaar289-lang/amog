import re
from docx import Document
from docx.shared import Pt, Inches
from docx.enum.text import WD_ALIGN_PARAGRAPH

def parse_docx_to_blocks(file_path):
    """Парсинг Word документа на блоки по номерам"""
    doc = Document(file_path)
    blocks = []
    current_block = None
    
    for para in doc.paragraphs:
        text = para.text.strip()
        if not text:
            continue
        
        # Проверка на номер блока (1, 1.1, 1.2.3 и т.д.)
        match = re.match(r'^(\d+(?:\.\d+)*)\s+(.+)', text)
        if match:
            # Сохранить предыдущий блок
            if current_block:
                blocks.append(current_block)
            
            # Начать новый блок
            block_number = match.group(1)
            title = match.group(2)
            current_block = {
                'block_number': block_number,
                'title': title,
                'content': '',
                'section': get_section(block_number),
                'subsection': get_subsection(block_number)
            }
        elif current_block:
            # Добавить текст к текущему блоку
            if current_block['content']:
                current_block['content'] += '\n'
            current_block['content'] += text
    
    # Сохранить последний блок
    if current_block:
        blocks.append(current_block)
    
    return blocks

def get_section(block_number):
    """Получить раздел по номеру блока"""
    parts = block_number.split('.')
    if len(parts) >= 1:
        return f"Раздел {parts[0]}"
    return None

def get_subsection(block_number):
    """Получить подраздел по номеру блока"""
    parts = block_number.split('.')
    if len(parts) >= 2:
        return f"Подраздел {'.'.join(parts[:2])}"
    return None

def create_policy_document(policy_data, blocks_data, output_path):
    """Создание Word документа учётной политики"""
    doc = Document()
    
    # Титульный лист
    title = doc.add_heading(policy_data['title'], 0)
    title.alignment = WD_ALIGN_PARAGRAPH.CENTER
    
    org_info = doc.add_paragraph()
    org_info.add_run(f"\n\n{policy_data['organization_name']}\n").bold = True
    org_info.add_run(f"ИНН: {policy_data['organization_inn']}\n")
    org_info.alignment = WD_ALIGN_PARAGRAPH.CENTER
    
    doc.add_page_break()
    
    # Содержание
    doc.add_heading('Содержание', 1)
    for idx, block in enumerate(blocks_data, 1):
        doc.add_paragraph(f"{block['block_number']}. {block['title']}")
    
    doc.add_page_break()
    
    # Блоки
    for block in blocks_data:
        heading = doc.add_heading(f"{block['block_number']}. {block['title']}", 2)
        content = doc.add_paragraph(block['content'])
        doc.add_paragraph()  # Пустая строка
    
    # Подписи
    doc.add_page_break()
    doc.add_heading('Утверждение', 1)
    
    signature_table = doc.add_table(rows=3, cols=2)
    signature_table.cell(0, 0).text = 'Руководитель:'
    signature_table.cell(0, 1).text = '_________________'
    signature_table.cell(1, 0).text = 'Главный бухгалтер:'
    signature_table.cell(1, 1).text = '_________________'
    signature_table.cell(2, 0).text = f"Дата: {policy_data['date']}"
    
    doc.save(output_path)
    return output_path

