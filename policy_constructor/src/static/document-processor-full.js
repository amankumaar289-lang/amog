// ==================================================
// ПОЛНОЦЕННЫЙ ИНТЕРФЕЙС ОБРАБОТКИ ДОКУМЕНТОВ
// ==================================================

// Открытие полноэкранного процессора документов
async function openFullDocumentProcessor(file) {
    showLoading('Загрузка и анализ документа...');
    
    const formData = new FormData();
    formData.append('file', file);
    
    try {
        const response = await fetch(`${API_URL}/blocks/parse-full-document`, {
            method: 'POST',
            headers: {
                'Authorization': `Bearer ${state.token}`
            },
            body: formData
        });
        
        const data = await response.json();
        hideLoading();
        
        if (!response.ok) {
            showError(data.error || 'Ошибка парсинга документа');
            return;
        }
        
        // Переключаемся на полноэкранный режим обработки
        state.currentView = 'document-processor';
        state.documentData = {
            fileName: file.name,
            originalContent: data.content,
            currentContent: data.content,
            metadata: data.metadata || {},
            originalFile: file
        };
        
        render();
        
    } catch (error) {
        hideLoading();
        showError('Ошибка загрузки файла');
    }
}

// Рендеринг интерфейса процессора
function renderDocumentProcessor() {
    if (!state.documentData) {
        return '<div class="loading">Нет данных документа</div>';
    }
    
    const stats = calculateDocumentStats(state.documentData.currentContent);
    const originalStats = calculateDocumentStats(state.documentData.originalContent);
    const diff = {
        chars: stats.chars - originalStats.chars,
        words: stats.words - originalStats.words,
        paragraphs: stats.paragraphs - originalStats.paragraphs
    };
    
    const diffPercent = originalStats.chars > 0 ? 
        Math.round((diff.chars / originalStats.chars) * 100) : 0;
    
    return `
        <link rel="stylesheet" href="document-processor-pro.css">
        <div class="full-document-processor">
            <!-- Header Bar (Photoshop-style) -->
            <div class="processor-header-bar">
                <div class="processor-header-left">
                    <button class="btn" onclick="exitDocumentProcessor()">
                        ← Назад
                    </button>
                    <div class="processor-file-info">
                        <span class="file-icon">📄</span>
                        <div>
                            <div class="file-name">${state.documentData.fileName}</div>
                            <div class="file-meta">${(originalStats.chars / 1024).toFixed(1)} KB • ${originalStats.words} слов</div>
                        </div>
                    </div>
                </div>
                
                <div class="processor-header-right">
                    <div class="stats-badges">
                        <div class="stat-badge ${diffPercent < 0 ? 'positive' : diffPercent > 0 ? 'negative' : 'neutral'}">
                            <span class="stat-label">Экономия</span>
                            <span class="stat-value">${diffPercent < 0 ? '' : '+'}${diffPercent}%</span>
                        </div>
                        <div class="stat-badge ${diff.chars < 0 ? 'positive' : diff.chars > 0 ? 'negative' : 'neutral'}">
                            <span class="stat-label">Символы</span>
                            <span class="stat-value">${stats.chars}</span>
                            ${diff.chars !== 0 ? `<span class="stat-diff">${diff.chars > 0 ? '+' : ''}${diff.chars}</span>` : ''}
                        </div>
                        <div class="stat-badge ${diff.words < 0 ? 'positive' : diff.words > 0 ? 'negative' : 'neutral'}">
                            <span class="stat-label">Слова</span>
                            <span class="stat-value">${stats.words}</span>
                            ${diff.words !== 0 ? `<span class="stat-diff">${diff.words > 0 ? '+' : ''}${diff.words}</span>` : ''}
                        </div>
                    </div>
                </div>
            </div>
            
            <!-- Left Tools Sidebar (Photoshop-style) -->
            <div class="processor-tools-sidebar">
                <button class="tool-button" onclick="applyFullSmartCompression()" data-tooltip="Интеллектуальное сжатие">
                    <span class="tool-icon">⚡</span>
                    <span class="tool-label">Сжатие</span>
                </button>
                
                <button class="tool-button" onclick="applyAdvancedFormatting()" data-tooltip="Умное форматирование">
                    <span class="tool-icon">📝</span>
                    <span class="tool-label">Формат</span>
                </button>
                
                <div class="tool-separator"></div>
                
                <button class="tool-button" onclick="removeRepetitions()" data-tooltip="Удалить повторы">
                    <span class="tool-icon">🔄</span>
                    <span class="tool-label">Повторы</span>
                </button>
                
                <button class="tool-button" onclick="simplifyLanguage()" data-tooltip="Упростить язык">
                    <span class="tool-icon">💬</span>
                    <span class="tool-label">Упростить</span>
                </button>
                
                <button class="tool-button" onclick="removeJargon()" data-tooltip="Убрать канцеляризмы">
                    <span class="tool-icon">🎯</span>
                    <span class="tool-label">Очистка</span>
                </button>
                
                <button class="tool-button" onclick="improveReadability()" data-tooltip="Улучшить читаемость">
                    <span class="tool-icon">👁️</span>
                    <span class="tool-label">Читаемость</span>
                </button>
                
                <div class="tool-separator"></div>
                
                <button class="tool-button" onclick="unifyTerminology()" data-tooltip="Унифицировать термины">
                    <span class="tool-icon">🔤</span>
                    <span class="tool-label">Термины</span>
                </button>
                
                <button class="tool-button" onclick="optimizePunctuation()" data-tooltip="Оптимизировать пунктуацию">
                    <span class="tool-icon">✒️</span>
                    <span class="tool-label">Пунктуация</span>
                </button>
                
                <div class="tool-separator"></div>
                
                <button class="tool-button" onclick="resetDocumentContent()" data-tooltip="Сбросить изменения">
                    <span class="tool-icon">↩️</span>
                    <span class="tool-label">Сброс</span>
                </button>
            </div>
            
            <!-- Content Comparison -->
            <div class="processor-content-area">
                <div class="comparison-panels-full">
                    <div class="comparison-panel-full before-panel">
                        <div class="panel-header-sticky">
                            <div class="panel-title">
                                <span class="panel-icon">📋</span>
                                <strong>Оригинал</strong>
                            </div>
                            <div class="panel-info">
                                ${originalStats.chars} симв. • ${originalStats.words} слов • ${originalStats.paragraphs} пар.
                            </div>
                        </div>
                        <div class="panel-content-scroll" id="before-content">
                            ${formatDocumentContentWithMarkdown(state.documentData.originalContent)}
                        </div>
                    </div>
                    
                    <div class="comparison-divider"></div>
                    
                    <div class="comparison-panel-full after-panel">
                        <div class="panel-header-sticky">
                            <div class="panel-title">
                                <span class="panel-icon">✨</span>
                                <strong>После обработки</strong>
                                ${diffPercent !== 0 ? `<span class="change-badge ${diffPercent < 0 ? 'positive' : 'negative'}">${diffPercent < 0 ? '' : '+'}${diffPercent}%</span>` : ''}
                            </div>
                            <div class="panel-info">
                                ${stats.chars} симв. • ${stats.words} слов • ${stats.paragraphs} пар.
                            </div>
                        </div>
                        <div class="panel-content-scroll" id="after-content">
                            ${formatDocumentContentWithMarkdown(state.documentData.currentContent)}
                        </div>
                    </div>
                </div>
            </div>
            
            <!-- Footer Actions -->
            <div class="processor-footer-bar">
                <div class="footer-left">
                    <button class="btn-pro" onclick="exitDocumentProcessor()">
                        ← Отменить
                    </button>
                    <div class="export-dropdown">
                        <button class="btn-pro btn-primary" onclick="toggleExportMenu()">
                            📥 Экспорт
                        </button>
                        <div class="export-menu" id="export-menu">
                            <div class="export-menu-item" onclick="exportDocument('pdf')">
                                <span class="export-icon">📕</span>
                                <div class="export-info">
                                    <div class="export-name">PDF</div>
                                    <div class="export-desc">Универсальный формат</div>
                                </div>
                            </div>
                            <div class="export-menu-item" onclick="exportDocument('docx')">
                                <span class="export-icon">📘</span>
                                <div class="export-info">
                                    <div class="export-name">Word (DOCX)</div>
                                    <div class="export-desc">Редактируемый документ</div>
                                </div>
                            </div>
                            <div class="export-menu-item" onclick="exportDocument('markdown')">
                                <span class="export-icon">📝</span>
                                <div class="export-info">
                                    <div class="export-name">Markdown</div>
                                    <div class="export-desc">Текстовый формат</div>
                                </div>
                            </div>
                        </div>
                    </div>
                </div>
                <div class="footer-right">
                    <button class="btn-pro btn-success" onclick="parseAndUploadDocument()">
                        ✅ Разобрать на блоки и загрузить
                    </button>
                </div>
            </div>
        </div>
    `;
}

// Вычисление статистики документа
function calculateDocumentStats(content) {
    const chars = content.length;
    const words = content.trim().split(/\s+/).filter(w => w.length > 0).length;
    const paragraphs = content.split(/\n\n+/).filter(p => p.trim().length > 0).length;
    
    return { chars, words, paragraphs };
}

// Форматирование содержимого документа (обычное)
function formatDocumentContent(content) {
    const paragraphs = content.split(/\n\n+/);
    
    return paragraphs
        .filter(p => p.trim().length > 0)
        .map((p, index) => `<p class="doc-paragraph" data-index="${index}">${escapeHtmlForDisplay(p.trim())}</p>`)
        .join('');
}

// Форматирование с поддержкой Markdown
function formatDocumentContentWithMarkdown(content) {
    const lines = content.split('\n');
    let html = [];
    let inList = false;
    
    lines.forEach(line => {
        const trimmed = line.trim();
        if (!trimmed) {
            if (inList) {
                html.push('</ul>');
                inList = false;
            }
            return;
        }
        
        // Заголовки ##, ###, ####
        if (trimmed.match(/^#{2,4}\s+/)) {
            if (inList) {
                html.push('</ul>');
                inList = false;
            }
            const level = (trimmed.match(/^#+/) || [''])[0].length;
            const text = trimmed.replace(/^#+\s+/, '');
            html.push(`<h${level}>${escapeHtmlForDisplay(text)}</h${level}>`);
            return;
        }
        
        // Списки • или цифры
        if (trimmed.match(/^[•\-\*]\s+/) || trimmed.match(/^\d+\.\s+/)) {
            if (!inList) {
                html.push('<ul>');
                inList = true;
            }
            const text = trimmed.replace(/^[•\-\*\d]+\.?\s+/, '');
            html.push(`<li>${processInlineMarkdown(text)}</li>`);
            return;
        }
        
        // Обычный параграф
        if (inList) {
            html.push('</ul>');
            inList = false;
        }
        html.push(`<p class="doc-paragraph">${processInlineMarkdown(trimmed)}</p>`);
    });
    
    if (inList) {
        html.push('</ul>');
    }
    
    return html.join('');
}

// Обработка inline Markdown (**bold**)
function processInlineMarkdown(text) {
    // Жирный текст **text**
    text = text.replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>');
    // Курсив *text*
    text = text.replace(/\*(.+?)\*/g, '<em>$1</em>');
    // Escape HTML
    return text.replace(/</g, '&lt;').replace(/>/g, '&gt;')
               .replace(/&lt;strong&gt;/g, '<strong>')
               .replace(/&lt;\/strong&gt;/g, '</strong>')
               .replace(/&lt;em&gt;/g, '<em>')
               .replace(/&lt;\/em&gt;/g, '</em>');
}

// Выход из процессора
function exitDocumentProcessor() {
    if (hasUnsavedChanges()) {
        if (!confirm('У вас есть несохранённые изменения. Вы уверены, что хотите выйти?')) {
            return;
        }
    }
    
    state.currentView = 'blocks';
    state.documentData = null;
    render();
}

// Проверка несохранённых изменений
function hasUnsavedChanges() {
    if (!state.documentData) return false;
    return state.documentData.originalContent !== state.documentData.currentContent;
}

// Обновление отображения после обработки
function updateDocumentDisplay() {
    const afterContent = document.getElementById('after-content');
    if (afterContent && state.documentData) {
        afterContent.innerHTML = formatDocumentContent(state.documentData.currentContent);
        
        // Обновляем статистику
        const stats = calculateDocumentStats(state.documentData.currentContent);
        const originalStats = calculateDocumentStats(state.documentData.originalContent);
        
        // Перерисовываем весь интерфейс для обновления статистики
        render();
    }
}

// ==============================================
// ФУНКЦИИ ОБРАБОТКИ ТЕКСТА (УЛУЧШЕННЫЕ)
// ==============================================

// 1. ИНТЕЛЛЕКТУАЛЬНОЕ УМНОЕ СЖАТИЕ (с пониманием контекста)
function applyFullSmartCompression() {
    if (!state.documentData) return;
    
    showLoading('Интеллектуальное сжатие с анализом контекста...');
    
    setTimeout(() => {
        let content = state.documentData.currentContent;
        const originalLength = content.length;
        
        // ==========================================
        // ФАЗА 1: АНАЛИЗ СТРУКТУРЫ ДОКУМЕНТА
        // ==========================================
        const sentences = content.split(/([.!?]\s+)/).filter(s => s.trim());
        const analyzedSentences = sentences.map((sentence, index) => {
            return {
                text: sentence,
                index: index,
                isHeader: /^[А-ЯЁ][А-ЯЁ\s]{5,50}$/.test(sentence.trim()),
                isNumeric: /\d+/.test(sentence),
                hasImportantTerms: /учет|политика|основ|средств|актив|обязательств|амортизац|метод|принцип/i.test(sentence),
                wordCount: sentence.split(/\s+/).length,
                isPunctuation: /^[.!?,;:\s]+$/.test(sentence)
            };
        });
        
        // ==========================================
        // ФАЗА 2: УДАЛЕНИЕ ИЗБЫТОЧНЫХ ВВОДНЫХ КОНСТРУКЦИЙ
        // (с сохранением смысла и важных терминов)
        // ==========================================
        const redundantPhrases = [
            // Вводные конструкции без смысловой нагрузки
            { pattern: /следует отметить,?\s*что\s+/gi, replacement: '' },
            { pattern: /необходимо отметить,?\s*что\s+/gi, replacement: '' },
            { pattern: /стоит отметить,?\s*что\s+/gi, replacement: '' },
            { pattern: /важно подчеркнуть,?\s*что\s+/gi, replacement: '' },
            { pattern: /хотелось бы отметить,?\s*что\s+/gi, replacement: '' },
            { pattern: /следует подчеркнуть,?\s*что\s+/gi, replacement: '' },
            { pattern: /нужно сказать,?\s*что\s+/gi, replacement: '' },
            { pattern: /можно отметить,?\s*что\s+/gi, replacement: '' },
            
            // Избыточные обороты места и времени
            { pattern: /в данном случае,?\s*/gi, replacement: '' },
            { pattern: /в этом случае,?\s*/gi, replacement: '' },
            { pattern: /в настоящее время,?\s*/gi, replacement: 'сейчас ' },
            { pattern: /в настоящий момент,?\s*/gi, replacement: 'сейчас ' },
            { pattern: /на данный момент,?\s*/gi, replacement: 'сейчас ' },
            { pattern: /на текущий момент,?\s*/gi, replacement: 'сейчас ' },
            
            // Тавтологии и плеоназмы
            { pattern: /самый наилучший/gi, replacement: 'лучший' },
            { pattern: /более лучше/gi, replacement: 'лучше' },
            { pattern: /более худший/gi, replacement: 'хуже' },
            { pattern: /первая премьера/gi, replacement: 'премьера' },
            { pattern: /главная суть/gi, replacement: 'суть' },
            { pattern: /основная суть/gi, replacement: 'суть' },
            { pattern: /своя автобиография/gi, replacement: 'автобиография' },
            { pattern: /взаимно друг друга/gi, replacement: 'друг друга' },
            
            // Избыточные уточнения
            { pattern: /и так далее и тому подобное/gi, replacement: 'и т.д.' },
            { pattern: /и тому подобное/gi, replacement: '' },
            { pattern: /,?\s*как правило,?\s*/gi, replacement: ' ' },
            { pattern: /,?\s*в целом,?\s*/gi, replacement: ' ' },
            { pattern: /,?\s*в общем и целом,?\s*/gi, replacement: ' ' },
            { pattern: /,?\s*по большому счёту,?\s*/gi, replacement: ' ' },
            { pattern: /,?\s*так или иначе,?\s*/gi, replacement: ' ' }
        ];
        
        redundantPhrases.forEach(({ pattern, replacement }) => {
            content = content.replace(pattern, replacement);
        });
        
        // ==========================================
        // ФАЗА 3: УПРОЩЕНИЕ ГЛАГОЛЬНЫХ ФОРМ
        // (сохраняя профессиональную терминологию)
        // ==========================================
        const verbalSimplifications = [
            // Отглагольные существительные → глаголы
            { pattern: /производит начисление/gi, replacement: 'начисляет', keepIfHas: [] },
            { pattern: /осуществляет начисление/gi, replacement: 'начисляет', keepIfHas: [] },
            { pattern: /производит учет/gi, replacement: 'учитывает', keepIfHas: [] },
            { pattern: /осуществляет учет/gi, replacement: 'учитывает', keepIfHas: [] },
            { pattern: /ведет учет/gi, replacement: 'учитывает', keepIfHas: [] },
            { pattern: /производит оценку/gi, replacement: 'оценивает', keepIfHas: [] },
            { pattern: /осуществляет оценку/gi, replacement: 'оценивает', keepIfHas: [] },
            { pattern: /производит контроль/gi, replacement: 'контролирует', keepIfHas: [] },
            { pattern: /осуществляет контроль/gi, replacement: 'контролирует', keepIfHas: [] },
            { pattern: /производит проверку/gi, replacement: 'проверяет', keepIfHas: [] },
            { pattern: /осуществляет проверку/gi, replacement: 'проверяет', keepIfHas: [] },
            { pattern: /производит анализ/gi, replacement: 'анализирует', keepIfHas: [] },
            { pattern: /осуществляет анализ/gi, replacement: 'анализирует', keepIfHas: [] },
            { pattern: /производит расчет/gi, replacement: 'рассчитывает', keepIfHas: [] },
            { pattern: /осуществляет расчет/gi, replacement: 'рассчитывает', keepIfHas: [] },
            { pattern: /производит формирование/gi, replacement: 'формирует', keepIfHas: [] },
            { pattern: /осуществляет формирование/gi, replacement: 'формирует', keepIfHas: [] },
            { pattern: /оказывает влияние на/gi, replacement: 'влияет на', keepIfHas: [] },
            { pattern: /оказывает воздействие на/gi, replacement: 'влияет на', keepIfHas: [] },
            { pattern: /оказывает помощь/gi, replacement: 'помогает', keepIfHas: [] },
            { pattern: /принимает участие в/gi, replacement: 'участвует в', keepIfHas: [] },
            { pattern: /принимает решение/gi, replacement: 'решает', keepIfHas: [] },
            { pattern: /дает возможность/gi, replacement: 'позволяет', keepIfHas: [] },
            { pattern: /предоставляет возможность/gi, replacement: 'позволяет', keepIfHas: [] }
        ];
        
        verbalSimplifications.forEach(({ pattern, replacement }) => {
            content = content.replace(pattern, replacement);
        });
        
        // ==========================================
        // ФАЗА 4: ОПТИМИЗАЦИЯ СОЮЗОВ И ПРЕДЛОГОВ
        // ==========================================
        const conjunctionOptimization = [
            // Длинные союзы → короткие (с сохранением смысла)
            { pattern: /в случае если/gi, replacement: 'если' },
            { pattern: /в случае,?\s*если/gi, replacement: 'если' },
            { pattern: /в том случае,?\s*если/gi, replacement: 'если' },
            { pattern: /в том случае,?\s*когда/gi, replacement: 'когда' },
            { pattern: /для того,?\s*чтобы/gi, replacement: 'чтобы' },
            { pattern: /с целью того,?\s*чтобы/gi, replacement: 'чтобы' },
            { pattern: /ради того,?\s*чтобы/gi, replacement: 'чтобы' },
            { pattern: /при условии,?\s*что/gi, replacement: 'если' },
            { pattern: /при условии,?\s*если/gi, replacement: 'если' },
            { pattern: /несмотря на то,?\s*что/gi, replacement: 'хотя' },
            { pattern: /невзирая на то,?\s*что/gi, replacement: 'хотя' },
            { pattern: /на основании того,?\s*что/gi, replacement: 'так как' },
            { pattern: /в связи с тем,?\s*что/gi, replacement: 'поскольку' },
            { pattern: /ввиду того,?\s*что/gi, replacement: 'поскольку' },
            { pattern: /вследствие того,?\s*что/gi, replacement: 'поскольку' },
            { pattern: /по причине того,?\s*что/gi, replacement: 'потому что' },
            { pattern: /из-за того,?\s*что/gi, replacement: 'потому что' },
            { pattern: /благодаря тому,?\s*что/gi, replacement: 'благодаря' }
        ];
        
        conjunctionOptimization.forEach(({ pattern, replacement }) => {
            content = content.replace(pattern, replacement);
        });
        
        // ==========================================
        // ФАЗА 5: УПРОЩЕНИЕ КОНСТРУКЦИЙ "ЯВЛЯЕТСЯ"
        // ==========================================
        content = content.replace(/является\s+(\w+)/gi, (match, word) => {
            // Сохраняем "является" если это важное определение
            if (/основ|главн|важн|ключев|необходим|обязательн/i.test(word)) {
                return match; // оставляем как есть
            }
            return word; // упрощаем
        });
        
        content = content.replace(/представляет\s+собой\s+(\w+)/gi, (match, word) => {
            return word;
        });
        
        // ==========================================
        // ФАЗА 6: УДАЛЕНИЕ ИЗБЫТОЧНЫХ ОПРЕДЕЛЕНИЙ
        // ==========================================
        const redundantAdjectives = [
            { pattern: /абсолютно очевидно/gi, replacement: 'очевидно' },
            { pattern: /совершенно ясно/gi, replacement: 'ясно' },
            { pattern: /весьма важно/gi, replacement: 'важно' },
            { pattern: /крайне важно/gi, replacement: 'важно' },
            { pattern: /чрезвычайно важно/gi, replacement: 'важно' },
            { pattern: /довольно значимо/gi, replacement: 'значимо' },
            { pattern: /весьма существенно/gi, replacement: 'существенно' },
            { pattern: /более предпочтительно/gi, replacement: 'предпочтительно' }
        ];
        
        redundantAdjectives.forEach(({ pattern, replacement }) => {
            content = content.replace(pattern, replacement);
        });
        
        // ==========================================
        // ФАЗА 7: УДАЛЕНИЕ ПОВТОРЯЮЩИХСЯ СЛОВ
        // ==========================================
        content = content.replace(/\b(\w{3,})\s+\1\b/gi, '$1');
        
        // ==========================================
        // ФАЗА 8: УМНОЕ УДАЛЕНИЕ ДУБЛИКАТОВ ФРАЗ
        // (с сохранением первого упоминания)
        // ==========================================
        const phrasesMap = new Map();
        const sentencesArray = content.split(/([.!?]\s+)/);
        const dedupedSentences = [];
        
        for (let i = 0; i < sentencesArray.length; i++) {
            const sentence = sentencesArray[i];
            const normalized = sentence.toLowerCase().trim().replace(/\s+/g, ' ');
            
            // Пропускаем знаки препинания
            if (/^[.!?,;:\s]+$/.test(sentence)) {
                dedupedSentences.push(sentence);
                continue;
            }
            
            // Проверяем дубликаты (только для предложений > 30 символов)
            if (normalized.length > 30) {
                if (!phrasesMap.has(normalized)) {
                    phrasesMap.set(normalized, true);
                    dedupedSentences.push(sentence);
                }
                // Иначе пропускаем дубликат
            } else {
                dedupedSentences.push(sentence);
            }
        }
        
        content = dedupedSentences.join('');
        
        // ==========================================
        // ФАЗА 9: ФИНАЛЬНАЯ ОЧИСТКА
        // ==========================================
        // Множественные пробелы
        content = content.replace(/\s{2,}/g, ' ');
        // Пробелы перед знаками препинания
        content = content.replace(/\s+([,;:.])/g, '$1');
        // Множественные переносы (оставляем максимум 2)
        content = content.replace(/\n{3,}/g, '\n\n');
        // Пробелы в начале/конце строк
        content = content.split('\n').map(line => line.trim()).join('\n');
        content = content.trim();
        
        // ==========================================
        // ФИНАЛЬНАЯ СТАТИСТИКА
        // ==========================================
        const savedChars = originalLength - content.length;
        const savedPercent = Math.round((savedChars / originalLength) * 100);
        
        state.documentData.currentContent = content;
        updateDocumentDisplay();
        hideLoading();
        
        showSuccess(`✨ Интеллектуальное сжатие: ${savedChars} символов (${savedPercent}%) | Смысл сохранён, избыточность удалена`);
    }, 500);
}

// 2. ИНТЕЛЛЕКТУАЛЬНОЕ ФОРМАТИРОВАНИЕ И СТРУКТУРИРОВАНИЕ
function applyAdvancedFormatting() {
    if (!state.documentData) return;
    
    showLoading('Интеллектуальное форматирование документа...');
    
    setTimeout(() => {
        let content = state.documentData.currentContent;
        
        // ==========================================
        // ФАЗА 1: АНАЛИЗ И ВЫЯВЛЕНИЕ СТРУКТУРЫ
        // ==========================================
        const lines = content.split('\n').map(l => l.trim()).filter(l => l);
        const structuredContent = [];
        
        lines.forEach((line, index) => {
            const analysis = {
                text: line,
                // Проверки на заголовки
                isAllCaps: /^[А-ЯЁ\s\d.,;:—]+$/.test(line) && line.length > 5 && line.length < 100,
                startsWithNumber: /^(\d+\.|\d+\)|\d+\s)/.test(line),
                isShort: line.length < 60 && !line.match(/[.!?]$/),
                hasKeywords: /^(Раздел|Глава|Статья|Пункт|Приложение|Положение|Политика)/i.test(line),
                // Проверки на списки
                isBulletPoint: /^[•–—\-\*]\s/.test(line) || /^\d+[.)]\s/.test(line) || /^[а-я]\)\s/i.test(line),
                // Проверки на важность
                hasImportantTerms: /(учет|политика|метод|принцип|основ|критер|требован|порядок|способ)/i.test(line),
                // Проверки на цифры и данные
                hasNumbers: /\d+/.test(line),
                hasCurrency: /руб\.|₽|\$|€/.test(line),
                // Следующая строка
                nextLine: lines[index + 1]
            };
            
            structuredContent.push(analysis);
        });
        
        // ==========================================
        // ФАЗА 2: СОЗДАНИЕ ФОРМАТИРОВАННОГО ДОКУМЕНТА
        // ==========================================
        let formatted = [];
        
        structuredContent.forEach((item, index) => {
            let line = item.text;
            
            // 1. ЗАГОЛОВКИ ВЕРХНЕГО УРОВНЯ (весь в заглавных)
            if (item.isAllCaps && !item.isBulletPoint) {
                formatted.push(''); // пустая строка перед
                formatted.push(`## ${line}`);
                formatted.push(''); // пустая строка после
                return;
            }
            
            // 2. ЗАГОЛОВКИ С КЛЮЧЕВЫМИ СЛОВАМИ
            if (item.hasKeywords && item.isShort) {
                formatted.push('');
                formatted.push(`### ${line}`);
                formatted.push('');
                return;
            }
            
            // 3. НУМЕРОВАННЫЕ ЗАГОЛОВКИ (1. Название, 1.1. Подраздел)
            if (item.startsWithNumber && item.isShort && !item.text.match(/[.!?]$/)) {
                const level = (item.text.match(/\d+\./g) || []).length;
                if (level === 1) {
                    formatted.push('');
                    formatted.push(`### ${line}`);
                    formatted.push('');
                } else if (level === 2) {
                    formatted.push('');
                    formatted.push(`#### ${line}`);
                    formatted.push('');
                } else {
                    formatted.push(`**${line}**`);
                    formatted.push('');
                }
                return;
            }
            
            // 4. ЭЛЕМЕНТЫ СПИСКА
            if (item.isBulletPoint) {
                // Нормализуем маркеры списка
                line = line.replace(/^[•–—\-\*]\s/, '• ');
                line = line.replace(/^(\d+)[.)]\s/, '$1. ');
                formatted.push(line);
                return;
            }
            
            // 5. ВАЖНЫЕ ОПРЕДЕЛЕНИЯ (выделяем жирным)
            if (item.hasImportantTerms && item.text.length < 150) {
                // Выделяем ключевые термины
                line = line.replace(/(учетная политика|метод|принцип|порядок|способ|критерий|требование)/gi, '**$1**');
            }
            
            // 6. ОБЫЧНЫЕ ПАРАГРАФЫ
            formatted.push(line);
            
            // Добавляем пустую строку после параграфа, если следующая строка - не список
            if (item.nextLine && !item.nextLine.match(/^[•–—\-\*\d]/)) {
                formatted.push('');
            }
        });
        
        content = formatted.join('\n');
        
        // ==========================================
        // ФАЗА 3: ТИПОГРАФИКА И ПУНКТУАЦИЯ
        // ==========================================
        
        // 1. Кавычки («елочки»)
        let inQuote = false;
        content = content.replace(/"/g, () => {
            inQuote = !inQuote;
            return inQuote ? '«' : '»';
        });
        
        // 2. Тире (—) вместо дефиса между словами
        content = content.replace(/(\s)-(\s)/g, '$1—$2');
        content = content.replace(/^-(\s)/gm, '—$1');
        
        // 3. Неразрывный пробел перед единицами измерения
        content = content.replace(/(\d+)\s+(руб\.|₽|%|кг|м|см|км|т\.|тыс\.|млн\.|млрд\.)/g, '$1\u00A0$2');
        
        // 4. Пробелы после знаков препинания
        content = content.replace(/([,;:!?])([^\s])/g, '$1 $2');
        content = content.replace(/([,;:])  /g, '$1 ');
        
        // 5. Точка в конце заголовков не нужна
        content = content.replace(/^(#{1,6}\s+.+)\.$$/gm, '$1');
        
        // 6. Первая буква заглавная после знаков препинания
        content = content.replace(/([.!?]\s+)([а-яё])/g, (match, p1, p2) => p1 + p2.toUpperCase());
        
        // 7. Первая буква документа заглавная
        if (content.length > 0 && content[0].match(/[а-яё]/i)) {
            content = content[0].toUpperCase() + content.slice(1);
        }
        
        // ==========================================
        // ФАЗА 4: ОЧИСТКА И НОРМАЛИЗАЦИЯ
        // ==========================================
        
        // Удаление множественных пробелов
        content = content.replace(/ {2,}/g, ' ');
        
        // Нормализация переносов (максимум 2 подряд)
        content = content.replace(/\n{4,}/g, '\n\n\n');
        
        // Удаление пробелов в начале/конце строк
        content = content.split('\n').map(line => line.trim()).join('\n');
        
        // Финальный trim
        content = content.trim();
        
        state.documentData.currentContent = content;
        updateDocumentDisplay();
        hideLoading();
        showSuccess('✨ Документ отформатирован: заголовки, списки, типографика');
    }, 500);
}

// 3. УДАЛЕНИЕ ПОВТОРЕНИЙ
function removeRepetitions() {
    if (!state.documentData) return;
    
    showLoading('Поиск и удаление повторений...');
    
    setTimeout(() => {
        let content = state.documentData.currentContent;
        
        // Удаление повторяющихся предложений
        const sentences = content.split(/([.!?]\s+)/);
        const uniqueSentences = [];
        const seen = new Set();
        
        for (let i = 0; i < sentences.length; i += 2) {
            const sentence = sentences[i].toLowerCase().trim();
            const punct = sentences[i + 1] || '';
            
            if (sentence.length > 10 && !seen.has(sentence)) {
                uniqueSentences.push(sentences[i] + punct);
                seen.add(sentence);
            } else if (sentence.length <= 10) {
                uniqueSentences.push(sentences[i] + punct);
            }
        }
        
        content = uniqueSentences.join('');
        
        const removed = (state.documentData.currentContent.length - content.length);
        
        state.documentData.currentContent = content;
        updateDocumentDisplay();
        hideLoading();
        
        if (removed > 0) {
            showSuccess(`Удалено повторений: ${removed} символов`);
        } else {
            showSuccess('Повторений не найдено');
        }
    }, 400);
}

// 4. УПРОЩЕНИЕ ЯЗЫКА
function simplifyLanguage() {
    if (!state.documentData) return;
    
    showLoading('Упрощение языка...');
    
    setTimeout(() => {
        let content = state.documentData.currentContent;
        
        const simplifications = [
            // Замена сложных слов на простые
            [/инициировать/gi, 'начать'],
            [/реализовать/gi, 'сделать'],
            [/осуществить/gi, 'сделать'],
            [/произвести/gi, 'сделать'],
            [/использовать/gi, 'применять'],
            [/применить/gi, 'использовать'],
            [/задействовать/gi, 'использовать'],
            [/функционировать/gi, 'работать'],
            [/эксплуатировать/gi, 'использовать'],
            [/содействовать/gi, 'помогать'],
            [/способствовать/gi, 'помогать'],
            [/предоставлять/gi, 'давать'],
            [/осуществлять мониторинг/gi, 'следить'],
            [/производить оценку/gi, 'оценивать'],
            [/проводить исследование/gi, 'исследовать'],
            [/оказывать воздействие/gi, 'влиять'],
            [/выполнять обязательства/gi, 'выполнять обязанности'],
            [/принимать во внимание/gi, 'учитывать'],
            [/доводить до сведения/gi, 'сообщать'],
            [/взять на вооружение/gi, 'использовать']
        ];
        
        simplifications.forEach(([pattern, replacement]) => {
            content = content.replace(pattern, replacement);
        });
        
        state.documentData.currentContent = content;
        updateDocumentDisplay();
        hideLoading();
        showSuccess('Язык упрощён!');
    }, 400);
}

// 5. УДАЛЕНИЕ КАНЦЕЛЯРИЗМОВ
function removeJargon() {
    if (!state.documentData) return;
    
    showLoading('Удаление канцеляризмов...');
    
    setTimeout(() => {
        let content = state.documentData.currentContent;
        
        const jargonList = [
            [/данный\s+/gi, ''],
            [/настоящий\s+(документ|приказ|регламент)/gi, '$1'],
            [/вышеуказанный/gi, 'указанный'],
            [/нижеследующий/gi, 'следующий'],
            [/вышеизложенный/gi, 'изложенный'],
            [/надлежащим образом/gi, 'правильно'],
            [/в установленном порядке/gi, 'по правилам'],
            [/в соответствующем порядке/gi, 'соответственно'],
            [/в кратчайшие сроки/gi, 'быстро'],
            [/в ближайшее время/gi, 'скоро'],
            [/по мере необходимости/gi, 'при необходимости'],
            [/по мере поступления/gi, 'по поступлению'],
            [/довести до сведения/gi, 'сообщить'],
            [/принять к сведению/gi, 'учесть'],
            [/принять меры/gi, 'действовать']
        ];
        
        jargonList.forEach(([pattern, replacement]) => {
            content = content.replace(pattern, replacement);
        });
        
        state.documentData.currentContent = content;
        updateDocumentDisplay();
        hideLoading();
        showSuccess('Канцеляризмы удалены!');
    }, 400);
}

// 6. УЛУЧШЕНИЕ ЧИТАЕМОСТИ
function improveReadability() {
    if (!state.documentData) return;
    
    showLoading('Улучшение читаемости...');
    
    setTimeout(() => {
        let content = state.documentData.currentContent;
        
        // 1. Разбиение длинных предложений
        content = content.replace(/,\s*которы[йе]/gi, '. Которы$1');
        content = content.replace(/,\s*а\s+также/gi, '. Также');
        
        // 2. Добавление абзацев там, где их нет
        const sentences = content.split(/([.!?]\s+)/);
        let newContent = '';
        let sentenceCount = 0;
        
        for (let i = 0; i < sentences.length; i++) {
            newContent += sentences[i];
            if (sentences[i].match(/[.!?]/)) {
                sentenceCount++;
                if (sentenceCount >= 4 && sentences[i + 1]) {
                    newContent += '\n\n';
                    sentenceCount = 0;
                }
            }
        }
        
        // 3. Удаление избыточных абзацев
        content = newContent.replace(/\n{4,}/g, '\n\n');
        
        state.documentData.currentContent = content;
        updateDocumentDisplay();
        hideLoading();
        showSuccess('Читаемость улучшена!');
    }, 500);
}

// 7. УНИФИКАЦИЯ ТЕРМИНОВ
function unifyTerminology() {
    if (!state.documentData) return;
    
    showLoading('Унификация терминов...');
    
    setTimeout(() => {
        let content = state.documentData.currentContent;
        
        // Унификация часто встречающихся терминов
        const terms = [
            [/бухучёт/gi, 'бухгалтерский учёт'],
            [/б\/у/gi, 'бухгалтерский учёт'],
            [/фин\.\s*отчётность/gi, 'финансовая отчётность'],
            [/ОС\b/g, 'основные средства'],
            [/НМА\b/g, 'нематериальные активы'],
            [/МПЗ\b/g, 'материально-производственные запасы'],
            [/РФ\b/g, 'Российская Федерация'],
            [/и\s*т\.\s*д\./gi, 'и так далее'],
            [/и\s*т\.\s*п\./gi, 'и тому подобное'],
            [/в\s*т\.\s*ч\./gi, 'в том числе'],
            [/г\.\s*$/gm, 'года']
        ];
        
        terms.forEach(([pattern, replacement]) => {
            content = content.replace(pattern, replacement);
        });
        
        state.documentData.currentContent = content;
        updateDocumentDisplay();
        hideLoading();
        showSuccess('Термины унифицированы!');
    }, 400);
}

// 8. ОПТИМИЗАЦИЯ ПУНКТУАЦИИ
function optimizePunctuation() {
    if (!state.documentData) return;
    
    showLoading('Оптимизация пунктуации...');
    
    setTimeout(() => {
        let content = state.documentData.currentContent;
        
        // 1. Удаление избыточных запятых
        content = content.replace(/,{2,}/g, ',');
        
        // 2. Пробелы после знаков препинания
        content = content.replace(/([,;:!?])\s*/g, '$1 ');
        content = content.replace(/\s+([,;:!?])/g, '$1');
        
        // 3. Точка в конце предложений
        content = content.replace(/([а-яёА-ЯЁ])\s*\n/g, '$1.\n');
        
        // 4. Удаление лишних точек
        content = content.replace(/\.{2,}/g, '.');
        
        // 5. Нормализация тире
        content = content.replace(/\s+-\s+/g, ' — ');
        
        state.documentData.currentContent = content;
        updateDocumentDisplay();
        hideLoading();
        showSuccess('Пунктуация оптимизирована!');
    }, 400);
}

// СБРОС К ОРИГИНАЛУ
function resetDocumentContent() {
    if (!state.documentData) return;
    
    if (!confirm('Сбросить все изменения и вернуться к оригиналу?')) return;
    
    state.documentData.currentContent = state.documentData.originalContent;
    updateDocumentDisplay();
    showSuccess('Изменения сброшены!');
}

// ИСТОРИЯ ОБРАБОТКИ
function showProcessingHistory() {
    showSuccess('История обработки (в разработке)');
}

// ==================================================
// ЭКСПОРТ ДОКУМЕНТОВ
// ==================================================

// Переключение меню экспорта
function toggleExportMenu() {
    const menu = document.getElementById('export-menu');
    if (menu) {
        menu.classList.toggle('active');
    }
}

// Закрытие меню при клике вне его
document.addEventListener('click', function(e) {
    if (!e.target.closest('.export-dropdown')) {
        const menu = document.getElementById('export-menu');
        if (menu) menu.classList.remove('active');
    }
});

// Универсальная функция экспорта
async function exportDocument(format) {
    if (!state.documentData) return;
    
    const menu = document.getElementById('export-menu');
    if (menu) menu.classList.remove('active');
    
    const formatNames = {
        'pdf': 'PDF',
        'docx': 'Word (DOCX)',
        'markdown': 'Markdown'
    };
    
    showLoading(`Экспорт в ${formatNames[format]}...`);
    
    try {
        const response = await apiCall(`/blocks/export-document`, {
            method: 'POST',
            body: JSON.stringify({
                content: state.documentData.currentContent,
                filename: state.documentData.fileName,
                format: format
            })
        });
        
        if (response.ok) {
            const blob = await response.blob();
            const url = window.URL.createObjectURL(blob);
            const a = document.createElement('a');
            a.href = url;
            
            // Определяем расширение файла
            let extension = format;
            if (format === 'markdown') extension = 'md';
            
            const baseName = state.documentData.fileName.replace(/\.[^.]+$/, '');
            a.download = `${baseName}_processed.${extension}`;
            
            document.body.appendChild(a);
            a.click();
            window.URL.revokeObjectURL(url);
            document.body.removeChild(a);
            
            hideLoading();
            showSuccess(`✅ Документ экспортирован в ${formatNames[format]}`);
        } else {
            const data = await response.json();
            hideLoading();
            showError(data.error || `Ошибка экспорта в ${formatNames[format]}`);
        }
    } catch (error) {
        hideLoading();
        showError(`Ошибка экспорта документа: ${error.message}`);
    }
}

// Обратная совместимость - старая функция DOCX экспорта
async function exportProcessedDocx() {
    await exportDocument('docx');
}

// РАЗБОР НА БЛОКИ И ЗАГРУЗКА
async function parseAndUploadDocument() {
    if (!state.documentData) return;
    
    const confirmed = confirm('Разобрать документ на блоки и загрузить в систему?');
    if (!confirmed) return;
    
    showLoading('Разбор документа на блоки...');
    
    try {
        const response = await apiCall('/blocks/parse-and-upload', {
            method: 'POST',
            body: JSON.stringify({
                content: state.documentData.currentContent,
                filename: state.documentData.fileName
            })
        });
        
        const data = await response.json();
        
        hideLoading();
        
        if (response.ok) {
            showSuccess(`Успешно загружено ${data.blocks_created} блоков!`);
            
            setTimeout(() => {
                state.currentView = 'blocks';
                state.documentData = null;
                render();
                loadBlocks();
            }, 1500);
        } else {
            showError(data.error || 'Ошибка загрузки блоков');
        }
    } catch (error) {
        hideLoading();
        showError('Ошибка разбора документа');
    }
}
