from flask import Blueprint, request, jsonify, send_file
from src.models.database import db, Block, User, AuditLog
from src.utils.auth import token_required, role_required
from src.utils.docx_parser import parse_docx_to_blocks
import os

blocks_bp = Blueprint('blocks', __name__)

@blocks_bp.route('/blocks', methods=['GET'])
@token_required
def get_blocks(token_data):
    page = request.args.get('page', 1, type=int)
    per_page = request.args.get('per_page', 20, type=int)
    search = request.args.get('search', '')
    industry = request.args.get('industry', '')
    accounting_type = request.args.get('accounting_type', '')
    status = request.args.get('status', 'approved')
    
    query = Block.query
    
    if search:
        query = query.filter(
            (Block.title.ilike(f'%{search}%')) | 
            (Block.content.ilike(f'%{search}%'))
        )
    
    if industry:
        query = query.filter((Block.industry == industry) | (Block.industry == 'all'))
    
    if accounting_type:
        query = query.filter((Block.accounting_type == accounting_type) | (Block.accounting_type == 'all'))
    
    if status:
        query = query.filter(Block.status == status)
    
    query = query.order_by(Block.block_number)
    
    pagination = query.paginate(page=page, per_page=per_page, error_out=False)
    
    blocks = [{
        'id': block.id,
        'block_number': block.block_number,
        'title': block.title,
        'content': block.content,
        'section': block.section,
        'subsection': block.subsection,
        'industry': block.industry,
        'accounting_type': block.accounting_type,
        'status': block.status,
        'version': block.version
    } for block in pagination.items]
    
    return jsonify({
        'blocks': blocks,
        'total': pagination.total,
        'pages': pagination.pages,
        'current_page': page
    }), 200

@blocks_bp.route('/blocks/<int:block_id>', methods=['GET'])
@token_required
def get_block(token_data, block_id):
    block = Block.query.get_or_404(block_id)
    
    return jsonify({
        'id': block.id,
        'block_number': block.block_number,
        'title': block.title,
        'content': block.content,
        'section': block.section,
        'subsection': block.subsection,
        'industry': block.industry,
        'accounting_type': block.accounting_type,
        'status': block.status,
        'version': block.version,
        'created_at': block.created_at.isoformat() if block.created_at else None
    }), 200

@blocks_bp.route('/blocks', methods=['POST'])
@token_required
@role_required('admin')
def create_block(token_data):
    data = request.get_json()
    
    block = Block(
        block_number=data['block_number'],
        title=data['title'],
        content=data['content'],
        section=data.get('section'),
        subsection=data.get('subsection'),
        industry=data['industry'],
        accounting_type=data['accounting_type'],
        status=data.get('status', 'draft'),
        created_by=token_data['user_id']
    )
    
    db.session.add(block)
    db.session.commit()
    
    # Аудит
    audit = AuditLog(
        user_id=token_data['user_id'],
        action='BLOCK_CREATED',
        entity_type='block',
        entity_id=block.id,
        details={'block_number': block.block_number},
        ip_address=request.remote_addr,
        user_agent=request.headers.get('User-Agent')
    )
    db.session.add(audit)
    db.session.commit()
    
    return jsonify({'message': 'Block created', 'block_id': block.id}), 201

@blocks_bp.route('/blocks/<int:block_id>', methods=['PUT'])
@token_required
@role_required('admin')
def update_block(token_data, block_id):
    block = Block.query.get_or_404(block_id)
    data = request.get_json()
    
    # Если блок утверждён, создать новую версию
    if block.status == 'approved':
        new_block = Block(
            block_number=block.block_number,
            title=data.get('title', block.title),
            content=data.get('content', block.content),
            section=data.get('section', block.section),
            subsection=data.get('subsection', block.subsection),
            industry=data.get('industry', block.industry),
            accounting_type=data.get('accounting_type', block.accounting_type),
            status='draft',
            version=block.version + 1,
            parent_block_id=block.id,
            created_by=token_data['user_id']
        )
        db.session.add(new_block)
        db.session.commit()
        
        audit = AuditLog(
            user_id=token_data['user_id'],
            action='BLOCK_VERSION_CREATED',
            entity_type='block',
            entity_id=new_block.id,
            details={'parent_id': block.id, 'version': new_block.version},
            ip_address=request.remote_addr,
            user_agent=request.headers.get('User-Agent')
        )
        db.session.add(audit)
        db.session.commit()
        
        return jsonify({'message': 'New version created', 'block_id': new_block.id}), 201
    else:
        # Обновить существующий блок
        block.title = data.get('title', block.title)
        block.content = data.get('content', block.content)
        block.section = data.get('section', block.section)
        block.subsection = data.get('subsection', block.subsection)
        block.industry = data.get('industry', block.industry)
        block.accounting_type = data.get('accounting_type', block.accounting_type)
        block.status = data.get('status', block.status)
        
        db.session.commit()
        
        audit = AuditLog(
            user_id=token_data['user_id'],
            action='BLOCK_UPDATED',
            entity_type='block',
            entity_id=block.id,
            ip_address=request.remote_addr,
            user_agent=request.headers.get('User-Agent')
        )
        db.session.add(audit)
        db.session.commit()
        
        return jsonify({'message': 'Block updated'}), 200

@blocks_bp.route('/blocks/<int:block_id>', methods=['DELETE'])
@token_required
@role_required('admin')
def delete_block(token_data, block_id):
    block = Block.query.get_or_404(block_id)
    
    audit = AuditLog(
        user_id=token_data['user_id'],
        action='BLOCK_DELETED',
        entity_type='block',
        entity_id=block.id,
        details={'block_number': block.block_number},
        ip_address=request.remote_addr,
        user_agent=request.headers.get('User-Agent')
    )
    db.session.add(audit)
    
    db.session.delete(block)
    db.session.commit()
    
    return jsonify({'message': 'Block deleted'}), 200

@blocks_bp.route('/blocks/upload', methods=['POST'])
@token_required
@role_required('admin')
def upload_docx(token_data):
    if 'file' not in request.files:
        return jsonify({'error': 'No file provided'}), 400
    
    file = request.files['file']
    if file.filename == '':
        return jsonify({'error': 'No file selected'}), 400
    
    if not file.filename.endswith('.docx'):
        return jsonify({'error': 'Only .docx files are allowed'}), 400
    
    # Сохранить файл
    upload_dir = os.path.join(os.path.dirname(os.path.dirname(os.path.dirname(__file__))), 'uploads')
    os.makedirs(upload_dir, exist_ok=True)
    file_path = os.path.join(upload_dir, file.filename)
    file.save(file_path)
    
    # Парсинг
    try:
        blocks_data = parse_docx_to_blocks(file_path)
        
        created_count = 0
        for block_data in blocks_data:
            block = Block(
                block_number=block_data['block_number'],
                title=block_data['title'],
                content=block_data['content'],
                section=block_data['section'],
                subsection=block_data['subsection'],
                industry='all',
                accounting_type='all',
                status='draft',
                created_by=token_data['user_id']
            )
            db.session.add(block)
            created_count += 1
        
        db.session.commit()
        
        # Аудит
        audit = AuditLog(
            user_id=token_data['user_id'],
            action='DOCX_UPLOADED',
            entity_type='block',
            details={'filename': file.filename, 'blocks_created': created_count},
            ip_address=request.remote_addr,
            user_agent=request.headers.get('User-Agent')
        )
        db.session.add(audit)
        db.session.commit()
        
        return jsonify({
            'message': 'File uploaded and parsed',
            'blocks_created': created_count
        }), 201
    except Exception as e:
        return jsonify({'error': str(e)}), 500
    finally:
        # Удалить файл
        if os.path.exists(file_path):
            os.remove(file_path)

@blocks_bp.route('/blocks/parse-full-document', methods=['POST'])
@token_required
@role_required('admin')
def parse_full_document(token_data):
    """Парсинг полного содержимого документа без разделения на блоки"""
    if 'file' not in request.files:
        return jsonify({'error': 'No file provided'}), 400
    
    file = request.files['file']
    if file.filename == '':
        return jsonify({'error': 'No file selected'}), 400
    
    if not file.filename.endswith('.docx'):
        return jsonify({'error': 'Only .docx files are allowed'}), 400
    
    # Сохранить файл временно
    upload_dir = os.path.join(os.path.dirname(os.path.dirname(os.path.dirname(__file__))), 'uploads')
    os.makedirs(upload_dir, exist_ok=True)
    file_path = os.path.join(upload_dir, f'full_{token_data["user_id"]}_{file.filename}')
    file.save(file_path)
    
    try:
        from docx import Document
        doc = Document(file_path)
        
        # Извлекаем весь текст из документа
        full_text = []
        for paragraph in doc.paragraphs:
            if paragraph.text.strip():
                full_text.append(paragraph.text.strip())
        
        content = '\n\n'.join(full_text)
        
        # Метаданные
        metadata = {
            'paragraphs': len(full_text),
            'chars': len(content),
            'words': len(content.split())
        }
        
        return jsonify({
            'message': 'Document parsed successfully',
            'content': content,
            'metadata': metadata
        }), 200
    except Exception as e:
        return jsonify({'error': f'Parsing error: {str(e)}'}), 500
    finally:
        if os.path.exists(file_path):
            os.remove(file_path)

@blocks_bp.route('/blocks/export-document', methods=['POST'])
@token_required
@role_required('admin')
def export_document(token_data):
    """Экспорт документа в PDF, DOCX или Markdown"""
    data = request.get_json()
    content = data.get('content', '')
    filename = data.get('filename', 'document')
    format_type = data.get('format', 'docx')
    
    if not content:
        return jsonify({'error': 'No content provided'}), 400
    
    # Директория для временных файлов
    export_dir = os.path.join(os.path.dirname(os.path.dirname(os.path.dirname(__file__))), 'downloads')
    os.makedirs(export_dir, exist_ok=True)
    
    try:
        if format_type == 'docx':
            # Экспорт в DOCX
            from docx import Document
            from docx.shared import Pt, RGBColor
            from docx.enum.text import WD_ALIGN_PARAGRAPH
            
            doc = Document()
            
            # Обработка контента с Markdown
            lines = content.split('\n')
            for line in lines:
                line = line.strip()
                if not line:
                    continue
                
                # Заголовки
                if line.startswith('## '):
                    p = doc.add_heading(line[3:], level=2)
                elif line.startswith('### '):
                    p = doc.add_heading(line[4:], level=3)
                elif line.startswith('#### '):
                    p = doc.add_heading(line[5:], level=4)
                # Списки
                elif line.startswith('• ') or line.startswith('- ') or line.startswith('* '):
                    p = doc.add_paragraph(line[2:], style='List Bullet')
                elif line[0:2].replace('.', '').isdigit():
                    p = doc.add_paragraph(line.split(' ', 1)[1] if ' ' in line else line, style='List Number')
                else:
                    # Обычный параграф
                    p = doc.add_paragraph()
                    # Обработка жирного текста **text**
                    parts = line.split('**')
                    for i, part in enumerate(parts):
                        if i % 2 == 0:
                            p.add_run(part)
                        else:
                            p.add_run(part).bold = True
            
            # Сохранение
            base_name = filename.rsplit('.', 1)[0]
            file_path = os.path.join(export_dir, f'{base_name}_processed.docx')
            doc.save(file_path)
            
            return send_file(file_path, as_attachment=True, download_name=f'{base_name}_processed.docx',
                           mimetype='application/vnd.openxmlformats-officedocument.wordprocessingml.document')
        
        elif format_type == 'pdf':
            # Экспорт в PDF через ReportLab
            try:
                from reportlab.lib.pagesizes import A4
                from reportlab.lib.styles import getSampleStyleSheet, ParagraphStyle
                from reportlab.lib.units import cm
                from reportlab.platypus import SimpleDocTemplate, Paragraph, Spacer, ListFlowable, ListItem
                from reportlab.lib.enums import TA_LEFT, TA_JUSTIFY
                from reportlab.pdfbase import pdfmetrics
                from reportlab.pdfbase.ttfonts import TTFont
                
                base_name = filename.rsplit('.', 1)[0]
                file_path = os.path.join(export_dir, f'{base_name}_processed.pdf')
                
                doc = SimpleDocTemplate(file_path, pagesize=A4,
                                       rightMargin=2*cm, leftMargin=2*cm,
                                       topMargin=2*cm, bottomMargin=2*cm)
                
                # Стили
                styles = getSampleStyleSheet()
                story = []
                
                # Обработка контента
                lines = content.split('\n')
                for line in lines:
                    line = line.strip()
                    if not line:
                        story.append(Spacer(1, 0.3*cm))
                        continue
                    
                    # Заголовки
                    if line.startswith('## '):
                        p = Paragraph(line[3:], styles['Heading2'])
                        story.append(p)
                        story.append(Spacer(1, 0.3*cm))
                    elif line.startswith('### '):
                        p = Paragraph(line[4:], styles['Heading3'])
                        story.append(p)
                        story.append(Spacer(1, 0.2*cm))
                    elif line.startswith('#### '):
                        p = Paragraph(line[5:], styles['Heading4'])
                        story.append(p)
                        story.append(Spacer(1, 0.2*cm))
                    # Списки
                    elif line.startswith(('• ', '- ', '* ')) or (len(line) > 2 and line[0].isdigit() and line[1] == '.'):
                        text = line[2:] if line.startswith(('• ', '- ', '* ')) else line.split(' ', 1)[1] if ' ' in line else line
                        p = Paragraph('• ' + text, styles['Normal'])
                        story.append(p)
                    else:
                        # Обработка жирного текста
                        text = line.replace('**', '<b>').replace('**', '</b>')
                        # Закрываем незакрытые теги
                        if text.count('<b>') != text.count('</b>'):
                            text = text.replace('<b>', '').replace('</b>', '')
                        p = Paragraph(text, styles['Normal'])
                        story.append(p)
                        story.append(Spacer(1, 0.2*cm))
                
                doc.build(story)
                
                return send_file(file_path, as_attachment=True, download_name=f'{base_name}_processed.pdf',
                               mimetype='application/pdf')
            except ImportError:
                return jsonify({'error': 'PDF export requires reportlab library. Install: pip install reportlab'}), 500
        
        elif format_type == 'markdown':
            # Экспорт в Markdown (просто сохраняем как есть)
            base_name = filename.rsplit('.', 1)[0]
            file_path = os.path.join(export_dir, f'{base_name}_processed.md')
            
            with open(file_path, 'w', encoding='utf-8') as f:
                f.write(content)
            
            return send_file(file_path, as_attachment=True, download_name=f'{base_name}_processed.md',
                           mimetype='text/markdown')
        
        else:
            return jsonify({'error': f'Unsupported format: {format_type}'}), 400
    
    except Exception as e:
        return jsonify({'error': f'Export error: {str(e)}'}), 500

@blocks_bp.route('/blocks/parse-preview', methods=['POST'])
@token_required
@role_required('admin')
def parse_preview(token_data):
    """Парсинг документа для предпросмотра без сохранения"""
    if 'file' not in request.files:
        return jsonify({'error': 'No file provided'}), 400
    
    file = request.files['file']
    if file.filename == '':
        return jsonify({'error': 'No file selected'}), 400
    
    if not file.filename.endswith('.docx'):
        return jsonify({'error': 'Only .docx files are allowed'}), 400
    
    # Сохранить файл временно
    upload_dir = os.path.join(os.path.dirname(os.path.dirname(os.path.dirname(__file__))), 'uploads')
    os.makedirs(upload_dir, exist_ok=True)
    file_path = os.path.join(upload_dir, f'preview_{token_data["user_id"]}_{file.filename}')
    file.save(file_path)
    
    # Парсинг
    try:
        blocks_data = parse_docx_to_blocks(file_path)
        
        # Возвращаем данные блоков без сохранения в БД
        result = []
        for block_data in blocks_data:
            result.append({
                'block_number': block_data['block_number'],
                'title': block_data['title'],
                'content': block_data['content'],
                'section': block_data.get('section', ''),
                'subsection': block_data.get('subsection', ''),
                'industry': 'all',
                'accounting_type': 'all',
                'status': 'draft'
            })
        
        return jsonify({
            'message': 'File parsed successfully',
            'blocks': result
        }), 200
    except Exception as e:
        return jsonify({'error': f'Parsing error: {str(e)}'}), 500
    finally:
        # Удалить временный файл
        if os.path.exists(file_path):
            os.remove(file_path)

@blocks_bp.route('/blocks/upload-processed', methods=['POST'])
@token_required
@role_required('admin')
def upload_processed(token_data):
    """Загрузка уже обработанных блоков из интерфейса обработки"""
    data = request.get_json()
    
    if not data or 'blocks' not in data:
        return jsonify({'error': 'No blocks data provided'}), 400
    
    blocks_data = data['blocks']
    
    if not isinstance(blocks_data, list) or len(blocks_data) == 0:
        return jsonify({'error': 'Invalid blocks data'}), 400
    
    try:
        created_count = 0
        for block_data in blocks_data:
            # Проверяем наличие обязательных полей
            if not all(k in block_data for k in ['block_number', 'title', 'content']):
                continue
            
            block = Block(
                block_number=block_data['block_number'],
                title=block_data['title'],
                content=block_data['content'],
                section=block_data.get('section'),
                subsection=block_data.get('subsection'),
                industry=block_data.get('industry', 'all'),
                accounting_type=block_data.get('accounting_type', 'all'),
                status=block_data.get('status', 'draft'),
                created_by=token_data['user_id']
            )
            db.session.add(block)
            created_count += 1
        
        db.session.commit()
        
        # Аудит
        audit = AuditLog(
            user_id=token_data['user_id'],
            action='DOCX_UPLOADED',
            entity_type='block',
            details={'blocks_created': created_count, 'processed': True},
            ip_address=request.remote_addr,
            user_agent=request.headers.get('User-Agent')
        )
        db.session.add(audit)
        db.session.commit()
        
        return jsonify({
            'message': 'Processed blocks uploaded',
            'blocks_created': created_count
        }), 201
    except Exception as e:
        db.session.rollback()
        return jsonify({'error': f'Upload error: {str(e)}'}), 500

@blocks_bp.route('/blocks/auto-select', methods=['POST'])
@token_required
@role_required('accountant', 'admin')
def auto_select_blocks(token_data):
    data = request.get_json() or {}
    
    user = User.query.get(token_data['user_id'])
    
    industry = data.get('industry')
    accounting_type = data.get('accounting_type')
    
    if not industry or not accounting_type:
        if user.organization:
            industry = user.organization.industry
            accounting_type = user.organization.accounting_type
        else:
            return jsonify({'error': 'Industry and accounting_type are required when user has no organization'}), 400
    
    blocks = Block.query.filter(
        Block.status == 'approved',
        (Block.industry == industry) | (Block.industry == 'all'),
        (Block.accounting_type == accounting_type) | (Block.accounting_type == 'all')
    ).order_by(Block.block_number).all()
    
    result = [{
        'id': block.id,
        'block_number': block.block_number,
        'title': block.title,
        'content': block.content
    } for block in blocks]
    
    return jsonify({'blocks': result}), 200

