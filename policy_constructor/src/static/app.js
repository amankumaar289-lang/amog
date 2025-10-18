// API базовый URL
const API_URL = '/api';

// Состояние приложения
let state = {
    user: null,
    token: null,
    currentView: 'login',
    blocks: [],
    selectedBlocks: [],
    policies: [],
    currentPage: 1
};

// =====================
// UI HELPER FUNCTIONS
// =====================

// Показать индикатор загрузки
function showLoading(message = 'Загрузка...', progress = null) {
    const overlay = document.getElementById('loading-overlay');
    const text = overlay.querySelector('.loading-text');
    const progressBar = document.getElementById('progress-bar');
    
    text.textContent = message;
    
    if (progress !== null) {
        progressBar.style.width = `${progress}%`;
    } else {
        progressBar.style.width = '0%';
    }
    
    overlay.classList.add('active');
}

// Скрыть индикатор загрузки
function hideLoading() {
    const overlay = document.getElementById('loading-overlay');
    overlay.classList.remove('active');
}

// Показать уведомление
function showNotification(title, message, type = 'success') {
    const notification = document.createElement('div');
    notification.className = `notification ${type}`;
    
    const icon = type === 'success' ? '✓' : type === 'error' ? '✕' : 'ℹ';
    
    notification.innerHTML = `
        <div class="notification-icon">${icon}</div>
        <div class="notification-content">
            <div class="notification-title">${title}</div>
            <div class="notification-message">${message}</div>
        </div>
        <button class="notification-close" onclick="this.parentElement.remove()">✕</button>
    `;
    
    document.body.appendChild(notification);
    
    setTimeout(() => {
        notification.style.animation = 'slideOutRight 0.4s cubic-bezier(0.4, 0, 0.2, 1) forwards';
        setTimeout(() => notification.remove(), 400);
    }, 5000);
}

// Показать модальное окно
function showModal(title, content, onConfirm = null, confirmText = 'Сохранить') {
    return new Promise((resolve) => {
        const overlay = document.createElement('div');
        overlay.className = 'modal-overlay active';
        
        overlay.innerHTML = `
            <div class="modal">
                <div class="modal-header">
                    <div class="modal-title">${title}</div>
                    <button class="modal-close">✕</button>
                </div>
                <div class="modal-body">
                    ${content}
                </div>
                <div class="modal-footer">
                    <button class="btn btn-secondary modal-cancel">Отмена</button>
                    <button class="btn btn-primary modal-confirm">${confirmText}</button>
                </div>
            </div>
        `;
        
        document.body.appendChild(overlay);
        
        const modal = overlay.querySelector('.modal');
        const closeBtn = overlay.querySelector('.modal-close');
        const cancelBtn = overlay.querySelector('.modal-cancel');
        const confirmBtn = overlay.querySelector('.modal-confirm');
        
        function closeModal(result = null) {
            overlay.style.animation = 'fadeOut 0.3s ease';
            modal.style.animation = 'modalSlideOut 0.3s cubic-bezier(0.4, 0, 0.2, 1)';
            setTimeout(() => {
                overlay.remove();
                resolve(result);
            }, 300);
        }
        
        closeBtn.onclick = () => closeModal(null);
        cancelBtn.onclick = () => closeModal(null);
        overlay.onclick = (e) => {
            if (e.target === overlay) closeModal(null);
        };
        
        confirmBtn.onclick = () => {
            if (onConfirm) {
                const result = onConfirm();
                if (result !== false) closeModal(result);
            } else {
                closeModal(true);
            }
        };
    });
}

// =====================
// END UI HELPERS
// =====================

// Инициализация
document.addEventListener('DOMContentLoaded', () => {
    const token = localStorage.getItem('token');
    if (token) {
        state.token = token;
        loadCurrentUser();
    } else {
        render();
    }
});

// API функции
async function apiCall(endpoint, options = {}) {
    const headers = {
        'Content-Type': 'application/json',
        ...options.headers
    };
    
    if (state.token) {
        headers['Authorization'] = `Bearer ${state.token}`;
    }
    
    const response = await fetch(`${API_URL}${endpoint}`, {
        ...options,
        headers
    });
    
    if (response.status === 401) {
        logout();
        throw new Error('Unauthorized');
    }
    
    return response;
}

async function login(email, password) {
    try {
        const response = await apiCall('/auth/login', {
            method: 'POST',
            body: JSON.stringify({ email, password })
        });
        
        const data = await response.json();
        
        if (response.ok) {
            state.token = data.token;
            state.user = data.user;
            localStorage.setItem('token', data.token);
            state.currentView = getDefaultView();
            render();
        } else {
            showError(data.error || 'Ошибка входа');
        }
    } catch (error) {
        showError('Ошибка подключения');
    }
}

async function loadCurrentUser() {
    try {
        const response = await apiCall('/auth/me');
        const data = await response.json();
        
        if (response.ok) {
            state.user = data;
            state.currentView = getDefaultView();
            loadBlocks();
        } else {
            logout();
        }
    } catch (error) {
        logout();
    }
}

function logout() {
    state.user = null;
    state.token = null;
    state.currentView = 'login';
    localStorage.removeItem('token');
    render();
}

function getDefaultView() {
    if (state.user.role === 'manager') return 'policies';
    return 'dashboard';
}

async function loadBlocks(page = 1, search = '', industry = '', accountingType = '') {
    try {
        let url = `/blocks?page=${page}&per_page=20`;
        if (search) url += `&search=${encodeURIComponent(search)}`;
        if (industry) url += `&industry=${industry}`;
        if (accountingType) url += `&accounting_type=${accountingType}`;
        
        const response = await apiCall(url);
        const data = await response.json();
        
        if (response.ok) {
            state.blocks = data.blocks;
            state.currentPage = data.current_page;
            state.totalPages = data.pages;
            render();
        }
    } catch (error) {
        showError('Ошибка загрузки блоков');
    }
}

async function loadPolicies(page = 1) {
    try {
        const response = await apiCall(`/policies?page=${page}&per_page=20`);
        const data = await response.json();
        
        if (response.ok) {
            state.policies = data.policies;
            state.currentPage = data.current_page;
            state.totalPages = data.pages;
            render();
        }
    } catch (error) {
        showError('Ошибка загрузки политик');
    }
}

async function createPolicy(title, blockIds, organizationId = null) {
    try {
        showLoading('Создание политики...', 50);
        
        const requestBody = { title, block_ids: blockIds };
        if (organizationId) {
            requestBody.organization_id = organizationId;
        }
        
        const response = await apiCall('/policies', {
            method: 'POST',
            body: JSON.stringify(requestBody)
        });
        
        const data = await response.json();
        
        showLoading('Завершение...', 100);
        
        setTimeout(() => {
            hideLoading();
            if (response.ok) {
                showConfetti();
                showSuccess('Политика успешно создана!');
                state.selectedBlocks = [];
                switchView('policies');
            } else {
                showError(data.error || 'Ошибка создания политики');
            }
        }, 500);
    } catch (error) {
        hideLoading();
        showError('Ошибка создания политики');
    }
}

async function approvePolicy(policyId) {
    try {
        showLoading('Утверждение политики...');
        
        const response = await apiCall(`/policies/${policyId}/approve`, {
            method: 'POST'
        });
        
        hideLoading();
        
        if (response.ok) {
            showConfetti();
            showSuccess('Политика успешно утверждена!');
            loadPolicies();
        } else {
            const data = await response.json();
            showError(data.error || 'Ошибка утверждения');
        }
    } catch (error) {
        hideLoading();
        showError('Ошибка утверждения политики');
    }
}

async function downloadPolicy(policyId, title) {
    try {
        const response = await apiCall(`/policies/${policyId}/download`);
        
        if (response.ok) {
            const blob = await response.blob();
            const url = window.URL.createObjectURL(blob);
            const a = document.createElement('a');
            a.href = url;
            a.download = `${title}.docx`;
            document.body.appendChild(a);
            a.click();
            window.URL.revokeObjectURL(url);
            document.body.removeChild(a);
        } else {
            showError('Ошибка скачивания');
        }
    } catch (error) {
        showError('Ошибка скачивания политики');
    }
}

async function uploadDocx() {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = '.docx';
    input.onchange = async (e) => {
        const file = e.target.files[0];
        if (!file) return;
        
        // Открываем полноэкранный интерфейс обработки (из document-processor-full.js)
        if (typeof openFullDocumentProcessor === 'function') {
            await openFullDocumentProcessor(file);
        } else {
            showError('Модуль обработки документов не загружен');
        }
    };
    input.click();
}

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
            metadata: data.metadata,
            originalFile: file
        };
        
        render();
        
    } catch (error) {
        hideLoading();
        showError('Ошибка загрузки файла');
    }
}

async function showDocumentProcessor(file) {
    showLoading('Загрузка и парсинг документа...', 0);
    
    const formData = new FormData();
    formData.append('file', file);
    
    try {
        // Загружаем и парсим документ для предпросмотра
        const response = await fetch(`${API_URL}/blocks/parse-preview`, {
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
        
        // Показываем интерфейс обработки
        openDocumentProcessorInterface(data.blocks, file);
        
    } catch (error) {
        hideLoading();
        showError('Ошибка загрузки файла');
    }
}

function openDocumentProcessorInterface(blocks, originalFile) {
    const processorModal = document.createElement('div');
    processorModal.className = 'document-processor-modal';
    processorModal.innerHTML = `
        <div class="document-processor-container">
            <div class="document-processor-header">
                <h2>🔧 Обработка документа</h2>
                <p>Файл: ${originalFile.name}</p>
                <button class="close-processor" onclick="closeDocumentProcessor()">✕</button>
            </div>
            
            <div class="document-processor-toolbar">
                <div class="processor-stats">
                    <div class="stat-item">
                        <span class="stat-label">Блоков:</span>
                        <span class="stat-value" id="blocks-count">${blocks.length}</span>
                    </div>
                    <div class="stat-item">
                        <span class="stat-label">Символов:</span>
                        <span class="stat-value" id="chars-count">${blocks.reduce((sum, b) => sum + b.content.length, 0)}</span>
                    </div>
                </div>
                
                <div class="processor-actions">
                    <button class="btn btn-primary" onclick="applySmartCompression()" title="Умное сжатие текста">
                        ⚡ Умное сжатие
                    </button>
                    <button class="btn btn-secondary" onclick="normalizeFormatting()" title="Нормализация форматирования">
                        📝 Форматирование
                    </button>
                    <button class="btn btn-secondary" onclick="removeDuplicates()" title="Удалить дубликаты">
                        🔄 Дубликаты
                    </button>
                    <button class="btn btn-secondary" onclick="cleanWhitespace()" title="Очистить пробелы">
                        🧹 Очистить
                    </button>
                    <button class="btn btn-secondary" onclick="resetAllBlocks()" title="Сбросить изменения">
                        ↩️ Сбросить
                    </button>
                </div>
            </div>
            
            <div class="document-processor-content">
                <div class="blocks-processor-list" id="blocks-processor-list">
                    ${blocks.map((block, index) => `
                        <div class="block-processor-item" data-index="${index}">
                            <div class="block-processor-header">
                                <div class="block-processor-number">${block.block_number}</div>
                                <div class="block-processor-title">${block.title}</div>
                                <div class="block-processor-meta">
                                    <span class="block-change-indicator" id="change-indicator-${index}"></span>
                                    <span class="block-char-count">${block.content.length} симв.</span>
                                </div>
                            </div>
                            <div class="block-processor-comparison">
                                <div class="comparison-column before">
                                    <div class="comparison-label">До</div>
                                    <div class="comparison-content" id="before-${index}">${escapeHtmlForDisplay(block.content)}</div>
                                </div>
                                <div class="comparison-column after">
                                    <div class="comparison-label">После</div>
                                    <div class="comparison-content" id="after-${index}">${escapeHtmlForDisplay(block.content)}</div>
                                </div>
                            </div>
                        </div>
                    `).join('')}
                </div>
            </div>
            
            <div class="document-processor-footer">
                <button class="btn btn-secondary" onclick="closeDocumentProcessor()">
                    Отмена
                </button>
                <button class="btn btn-success" onclick="applyAndUploadBlocks()">
                    ✅ Применить и загрузить (${blocks.length} блоков)
                </button>
            </div>
        </div>
    `;
    
    document.body.appendChild(processorModal);
    
    // Сохраняем данные в state
    state.processorData = {
        originalBlocks: JSON.parse(JSON.stringify(blocks)),
        currentBlocks: JSON.parse(JSON.stringify(blocks)),
        originalFile: originalFile
    };
    
    // Анимация появления
    setTimeout(() => {
        processorModal.classList.add('active');
    }, 10);
}

function escapeHtmlForDisplay(text) {
    return text
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#039;')
        .replace(/\n/g, '<br>');
}

function closeDocumentProcessor() {
    const modal = document.querySelector('.document-processor-modal');
    if (modal) {
        modal.classList.remove('active');
        setTimeout(() => {
            modal.remove();
            state.processorData = null;
        }, 300);
    }
}

function applySmartCompression() {
    if (!state.processorData) return;
    
    showLoading('Применение умного сжатия...');
    
    setTimeout(() => {
        const blocks = state.processorData.currentBlocks;
        
        blocks.forEach((block, index) => {
            // Умное сжатие текста
            let compressed = block.content;
            
            // 1. Удаление избыточных слов и фраз
            compressed = compressed
                .replace(/\b(следует отметить|необходимо отметить|стоит отметить),?\s*/gi, '')
                .replace(/\b(в данном случае|в этом случае|в том случае)\b/gi, '')
                .replace(/\b(таким образом|в связи с этим|в связи с чем)\b/gi, '')
                .replace(/\b(как правило|обычно|чаще всего)\b/gi, '')
                .replace(/\b(в соответствии с|согласно)\s+/gi, 'по ')
                .replace(/\b(осуществляется|производится|выполняется)\b/gi, 'делается')
                .replace(/\b(является|представляет собой)\b/gi, 'это');
            
            // 2. Замена длинных конструкций на короткие
            compressed = compressed
                .replace(/в случае если/gi, 'если')
                .replace(/в том числе/gi, 'включая')
                .replace(/для того чтобы/gi, 'чтобы')
                .replace(/при условии что/gi, 'если')
                .replace(/несмотря на то что/gi, 'хотя');
            
            // 3. Удаление повторов
            const words = compressed.split(/\s+/);
            const seenWords = new Set();
            const filtered = [];
            
            for (let i = 0; i < words.length; i++) {
                const word = words[i].toLowerCase();
                // Не удаляем повторы для коротких служебных слов
                if (word.length > 4) {
                    if (i > 0 && words[i-1].toLowerCase() === word) {
                        continue; // Пропускаем прямые повторы
                    }
                }
                filtered.push(words[i]);
            }
            
            compressed = filtered.join(' ');
            
            // 4. Очистка лишних пробелов
            compressed = compressed.replace(/\s+/g, ' ').trim();
            
            // Обновляем блок
            block.content = compressed;
            updateBlockDisplay(index, compressed, true);
        });
        
        hideLoading();
        showSuccess('Умное сжатие применено!');
        updateStats();
    }, 500);
}

function normalizeFormatting() {
    if (!state.processorData) return;
    
    showLoading('Нормализация форматирования...');
    
    setTimeout(() => {
        const blocks = state.processorData.currentBlocks;
        
        blocks.forEach((block, index) => {
            let normalized = block.content;
            
            // 1. Исправление пробелов
            normalized = normalized
                .replace(/\s+/g, ' ')  // Множественные пробелы → один
                .replace(/\s*([,;:.])\s*/g, '$1 ')  // Пробелы вокруг знаков
                .replace(/([.!?])\s+/g, '$1\n')  // Перенос после предложений
                .trim();
            
            // 2. Приведение к единому регистру начала предложений
            normalized = normalized.replace(/([.!?]\s*)([а-яё])/gi, (match, p1, p2) => {
                return p1 + p2.toUpperCase();
            });
            
            // 3. Первая буква заглавная
            if (normalized.length > 0) {
                normalized = normalized[0].toUpperCase() + normalized.slice(1);
            }
            
            block.content = normalized;
            updateBlockDisplay(index, normalized, true);
        });
        
        hideLoading();
        showSuccess('Форматирование нормализовано!');
        updateStats();
    }, 300);
}

function removeDuplicates() {
    if (!state.processorData) return;
    
    showLoading('Поиск и удаление дубликатов...');
    
    setTimeout(() => {
        const blocks = state.processorData.currentBlocks;
        const seenContents = new Set();
        let removedCount = 0;
        
        for (let i = blocks.length - 1; i >= 0; i--) {
            const content = blocks[i].content.trim().toLowerCase();
            if (seenContents.has(content)) {
                // Помечаем как удалённый
                const element = document.querySelector(`[data-index="${i}"]`);
                if (element) {
                    element.style.opacity = '0.5';
                    element.style.background = 'rgba(239, 68, 68, 0.1)';
                    const indicator = element.querySelector('.block-change-indicator');
                    if (indicator) {
                        indicator.textContent = 'Удалён (дубликат)';
                        indicator.style.color = 'var(--danger-color)';
                    }
                }
                blocks.splice(i, 1);
                removedCount++;
            } else {
                seenContents.add(content);
            }
        }
        
        hideLoading();
        if (removedCount > 0) {
            showSuccess(`Удалено ${removedCount} дубликатов!`);
            updateStats();
        } else {
            showSuccess('Дубликаты не найдены');
        }
    }, 300);
}

function cleanWhitespace() {
    if (!state.processorData) return;
    
    showLoading('Очистка пробелов...');
    
    setTimeout(() => {
        const blocks = state.processorData.currentBlocks;
        
        blocks.forEach((block, index) => {
            let cleaned = block.content;
            
            // Удаление всех лишних пробелов
            cleaned = cleaned
                .replace(/\s+/g, ' ')  // Множественные → один
                .replace(/^\s+|\s+$/gm, '')  // Начало/конец строк
                .trim();
            
            block.content = cleaned;
            updateBlockDisplay(index, cleaned, true);
        });
        
        hideLoading();
        showSuccess('Пробелы очищены!');
        updateStats();
    }, 200);
}

function resetAllBlocks() {
    if (!state.processorData) return;
    
    if (!confirm('Сбросить все изменения и вернуться к оригиналу?')) return;
    
    showLoading('Сброс изменений...');
    
    setTimeout(() => {
        // Восстанавливаем оригинальные блоки
        state.processorData.currentBlocks = JSON.parse(JSON.stringify(state.processorData.originalBlocks));
        
        state.processorData.currentBlocks.forEach((block, index) => {
            updateBlockDisplay(index, block.content, false);
            
            // Сбрасываем стили для удалённых блоков
            const element = document.querySelector(`[data-index="${index}"]`);
            if (element) {
                element.style.opacity = '1';
                element.style.background = '';
            }
        });
        
        hideLoading();
        showSuccess('Изменения сброшены!');
        updateStats();
    }, 200);
}

function updateBlockDisplay(index, newContent, showChange) {
    const afterElement = document.getElementById(`after-${index}`);
    const indicator = document.getElementById(`change-indicator-${index}`);
    const charCount = document.querySelector(`[data-index="${index}"] .block-char-count`);
    
    if (afterElement) {
        afterElement.innerHTML = escapeHtmlForDisplay(newContent);
        
        if (showChange) {
            afterElement.style.background = 'rgba(16, 185, 129, 0.1)';
            afterElement.style.borderLeft = '3px solid var(--success-color)';
        }
    }
    
    if (indicator && showChange) {
        const originalBlock = state.processorData.originalBlocks[index];
        const diff = newContent.length - originalBlock.content.length;
        const percent = Math.round((diff / originalBlock.content.length) * 100);
        
        indicator.textContent = diff < 0 ? `↓ ${Math.abs(percent)}%` : diff > 0 ? `↑ ${percent}%` : '=';
        indicator.style.color = diff < 0 ? 'var(--success-color)' : diff > 0 ? 'var(--danger-color)' : 'var(--text-secondary)';
    }
    
    if (charCount) {
        charCount.textContent = `${newContent.length} симв.`;
    }
}

function updateStats() {
    const blocksCount = document.getElementById('blocks-count');
    const charsCount = document.getElementById('chars-count');
    
    if (blocksCount) {
        blocksCount.textContent = state.processorData.currentBlocks.length;
    }
    
    if (charsCount) {
        const total = state.processorData.currentBlocks.reduce((sum, b) => sum + b.content.length, 0);
        charsCount.textContent = total;
    }
}

async function applyAndUploadBlocks() {
    if (!state.processorData) return;
    
    const blocks = state.processorData.currentBlocks;
    
    if (blocks.length === 0) {
        showError('Нет блоков для загрузки');
        return;
    }
    
    const confirmed = confirm(`Загрузить ${blocks.length} блоков в систему?`);
    if (!confirmed) return;
    
    closeDocumentProcessor();
    showLoading('Загрузка блоков в систему...', 0);
    
    try {
        let progress = 0;
        const progressInterval = setInterval(() => {
            progress += 10;
            if (progress <= 90) {
                showLoading(`Загрузка блоков... (${Math.floor(progress/10)}/${blocks.length})`, progress);
            }
        }, 200);
        
        // Отправляем обработанные блоки на сервер
        const response = await apiCall('/blocks/upload-processed', {
            method: 'POST',
            body: JSON.stringify({ blocks })
        });
        
        clearInterval(progressInterval);
        showLoading('Завершение...', 100);
        
        const data = await response.json();
        
        setTimeout(() => {
            hideLoading();
            if (response.ok) {
                showSuccess(`Успешно загружено ${data.blocks_created} блоков`);
                loadBlocks();
            } else {
                showError(data.error || 'Ошибка загрузки блоков');
            }
        }, 500);
    } catch (error) {
        hideLoading();
        showError('Ошибка загрузки блоков');
    }
}

async function createBlock(blockData) {
    try {
        const response = await apiCall('/blocks', {
            method: 'POST',
            body: JSON.stringify(blockData)
        });
        
        const data = await response.json();
        
        if (response.ok) {
            showSuccess('Блок создан');
            loadBlocks();
            return true;
        } else {
            showError(data.error || 'Ошибка создания блока');
            return false;
        }
    } catch (error) {
        showError('Ошибка создания блока');
        return false;
    }
}

async function updateBlock(blockId, blockData) {
    try {
        const response = await apiCall(`/blocks/${blockId}`, {
            method: 'PUT',
            body: JSON.stringify(blockData)
        });
        
        const data = await response.json();
        
        if (response.ok) {
            showSuccess(data.message || 'Блок обновлён');
            loadBlocks();
            return true;
        } else {
            showError(data.error || 'Ошибка обновления блока');
            return false;
        }
    } catch (error) {
        showError('Ошибка обновления блока');
        return false;
    }
}

async function deleteBlock(blockId) {
    if (!confirm('Удалить блок?')) return;
    
    try {
        const response = await apiCall(`/blocks/${blockId}`, {
            method: 'DELETE'
        });
        
        if (response.ok) {
            showSuccess('Блок удалён');
            loadBlocks();
        } else {
            const data = await response.json();
            showError(data.error || 'Ошибка удаления блока');
        }
    } catch (error) {
        showError('Ошибка удаления блока');
    }
}

async function loadOrganizations() {
    try {
        showLoading('Загрузка организаций...');
        const response = await apiCall('/admin/organizations');
        const data = await response.json();
        
        hideLoading();
        
        if (response.ok) {
            state.organizations = data.organizations;
            renderOrganizationsList(data.organizations);
        } else {
            showError('Ошибка загрузки организаций');
        }
    } catch (error) {
        hideLoading();
        showError('Ошибка загрузки организаций');
    }
}

function renderOrganizationsList(organizations) {
    const container = document.getElementById('organizations-grid');
    if (!container) return;
    
    if (organizations.length === 0) {
        container.innerHTML = '<div style="padding: 48px; text-align: center; color: var(--text-secondary);">Нет организаций</div>';
        return;
    }
    
    container.innerHTML = organizations.map(org => `
        <div class="block-card" style="cursor: default;">
            <div style="display: flex; justify-content: space-between; align-items: start; margin-bottom: 16px;">
                <div style="flex: 1;">
                    <div style="display: inline-block; background: linear-gradient(135deg, var(--primary-color) 0%, var(--secondary-color) 100%); color: white; padding: 4px 12px; border-radius: 8px; font-size: 11px; font-weight: 700; margin-bottom: 12px;">
                        ${org.inn}
                    </div>
                    <h3 style="font-size: 18px; font-weight: 700; color: var(--text-primary); margin-bottom: 8px;">
                        ${org.name}
                    </h3>
                </div>
            </div>
            
            <div style="margin-bottom: 16px;">
                <div style="display: flex; align-items: center; gap: 8px; margin-bottom: 6px; color: var(--text-secondary); font-size: 14px;">
                    <span>📋</span>
                    <span>КПП: ${org.kpp || 'Не указан'}</span>
                </div>
                <div style="display: flex; align-items: center; gap: 8px; margin-bottom: 6px; color: var(--text-secondary); font-size: 14px;">
                    <span>🏢</span>
                    <span>Отрасль: ${org.industry === 'education' ? 'Образование' : org.industry === 'healthcare' ? 'Здравоохранение' : 'Все'}</span>
                </div>
                <div style="display: flex; align-items: center; gap: 8px; color: var(--text-secondary); font-size: 14px;">
                    <span>📊</span>
                    <span>Тип учёта: ${org.accounting_type === 'budget' ? 'Бюджетный' : 'Бухгалтерский'}</span>
                </div>
            </div>
            
            <div class="block-actions">
                <button class="btn btn-primary btn-small" onclick="showEditOrganizationModal(${org.id}, ${escapeHtml(JSON.stringify(org))})">
                    ✏️ Редактировать
                </button>
                <button class="btn btn-danger btn-small" onclick="deleteOrganization(${org.id}, '${escapeHtml(org.name)}')">
                    🗑️ Удалить
                </button>
            </div>
        </div>
    `).join('');
}

async function loadUsers() {
    try {
        showLoading('Загрузка пользователей...');
        const response = await apiCall('/admin/users');
        const data = await response.json();
        
        hideLoading();
        
        if (response.ok) {
            state.users = data.users;
            state.allUsers = data.users;
            
            // Заполнить фильтр организаций
            const orgFilter = document.getElementById('org-filter');
            if (orgFilter && state.organizations) {
                const orgOptions = state.organizations.map(org => 
                    `<option value="${org.id}">${org.name}</option>`
                ).join('');
                orgFilter.innerHTML = '<option value="">Все организации</option>' + orgOptions;
            }
            
            renderUsersList(data.users);
        } else {
            showError('Ошибка загрузки пользователей');
        }
    } catch (error) {
        hideLoading();
        showError('Ошибка загрузки пользователей');
    }
}

function renderUsersList(users) {
    const container = document.getElementById('users-list');
    if (!container) return;
    
    if (users.length === 0) {
        container.innerHTML = '<div style="padding: 48px; text-align: center; color: var(--text-secondary);">Нет пользователей</div>';
        return;
    }
    
    const roleNames = {
        'admin': 'Администратор',
        'accountant': 'Бухгалтер',
        'manager': 'Руководитель'
    };
    
    const roleIcons = {
        'admin': '👑',
        'accountant': '📊',
        'manager': '👔'
    };
    
    container.innerHTML = `
        <div style="display: grid; gap: 16px;">
            ${users.map(user => `
                <div class="policy-card" style="padding: 20px;">
                    <div style="display: flex; justify-content: space-between; align-items: start; gap: 20px;">
                        <div style="display: flex; gap: 16px; flex: 1;">
                            <div class="user-avatar" style="width: 56px; height: 56px; font-size: 20px;">
                                ${user.full_name ? user.full_name.split(' ').map(n => n[0]).join('').substring(0, 2).toUpperCase() : user.email[0].toUpperCase()}
                            </div>
                            <div style="flex: 1;">
                                <div style="display: flex; align-items: center; gap: 8px; margin-bottom: 6px;">
                                    <h3 style="font-size: 18px; font-weight: 700; color: var(--text-primary); margin: 0;">
                                        ${user.full_name || user.email}
                                    </h3>
                                    ${!user.is_active ? '<span class="tag" style="background: rgba(239, 68, 68, 0.1); color: var(--danger-color); border-color: var(--danger-color);">Неактивен</span>' : ''}
                                </div>
                                <div style="color: var(--text-secondary); font-size: 14px; margin-bottom: 8px;">
                                    📧 ${user.email}
                                </div>
                                <div style="display: flex; gap: 12px; flex-wrap: wrap;">
                                    <div class="chip" style="cursor: default;">
                                        ${roleIcons[user.role]} ${roleNames[user.role]}
                                    </div>
                                    ${user.organization_name ? `
                                        <div class="chip" style="cursor: default; background: linear-gradient(135deg, rgba(16, 185, 129, 0.1) 0%, rgba(5, 150, 105, 0.1) 100%); border-color: rgba(16, 185, 129, 0.3); color: var(--success-color);">
                                            🏢 ${user.organization_name}
                                        </div>
                                    ` : ''}
                                </div>
                            </div>
                        </div>
                        <div style="display: flex; gap: 8px; flex-wrap: wrap; justify-content: flex-end;">
                            <button class="btn btn-secondary btn-small" onclick="toggleUserStatus(${user.id}, ${user.is_active})">
                                ${user.is_active ? '🔒 Деактивировать' : '✅ Активировать'}
                            </button>
                            <button class="btn btn-primary btn-small" onclick="showEditUserModal(${user.id}, ${escapeHtml(JSON.stringify(user))})">
                                ✏️ Редактировать
                            </button>
                        </div>
                    </div>
                </div>
            `).join('')}
        </div>
    `;
}

function escapeHtml(str) {
    return str.replace(/'/g, "\\'").replace(/"/g, '&quot;');
}

function filterUsers() {
    const roleFilter = document.getElementById('role-filter').value;
    const orgFilter = document.getElementById('org-filter').value;
    const statusFilter = document.getElementById('status-filter').value;
    
    let filtered = state.allUsers || state.users || [];
    
    if (roleFilter) {
        filtered = filtered.filter(u => u.role === roleFilter);
    }
    
    if (orgFilter) {
        filtered = filtered.filter(u => u.organization_id === parseInt(orgFilter));
    }
    
    if (statusFilter) {
        const isActive = statusFilter === 'active';
        filtered = filtered.filter(u => u.is_active === isActive);
    }
    
    renderUsersList(filtered);
}

async function loadAuditLog(page = 1) {
    try {
        const response = await apiCall(`/admin/audit-log?page=${page}&per_page=30`);
        const data = await response.json();
        
        if (response.ok) {
            state.auditLogs = data.logs;
            state.currentPage = data.current_page;
            state.totalPages = data.pages;
            render();
        }
    } catch (error) {
        showError('Ошибка загрузки журнала аудита');
    }
}

async function autoSelectBlocks() {
    if (!state.user.organization_id) {
        showError('Организация не указана');
        return;
    }
    
    try {
        const response = await apiCall('/blocks/auto-select', {
            method: 'POST',
            body: JSON.stringify({})
        });
        
        const data = await response.json();
        
        if (response.ok) {
            state.selectedBlocks = data.blocks.map(b => b.id);
            showSuccess(`Автоматически выбрано ${data.blocks.length} блоков`);
            render();
        } else {
            showError(data.error || 'Ошибка автоподбора');
        }
    } catch (error) {
        showError('Ошибка автоподбора');
    }
}

function toggleBlockSelection(blockId) {
    const index = state.selectedBlocks.indexOf(blockId);
    if (index > -1) {
        state.selectedBlocks.splice(index, 1);
    } else {
        state.selectedBlocks.push(blockId);
    }
    render();
}

function showError(message) {
    showNotification('Ошибка', message, 'error');
}

function showSuccess(message) {
    showNotification('Успешно', message, 'success');
}

// Рендеринг
function render() {
    const app = document.getElementById('app');
    
    if (!state.user) {
        app.innerHTML = renderLogin();
        attachLoginHandlers();
        return;
    }
    
    app.innerHTML = `
        <div class="app-layout">
            ${renderSidebar()}
            <div class="main-layout">
                <div class="container">
                    ${renderMainContent()}
                </div>
            </div>
        </div>
    `;
    
    attachHandlers();
    
    // Update theme toggle buttons
    const isDark = !document.body.classList.contains('light-mode');
    document.querySelectorAll('.theme-btn').forEach(btn => {
        const theme = btn.getAttribute('data-theme');
        btn.classList.toggle('active', (theme === 'dark' && isDark) || (theme === 'light' && !isDark));
    });
}

function renderLogin() {
    return `
        <div class="login-form">
            <h2>Конструктор учётных политик</h2>
            <div class="form-group">
                <label>Email</label>
                <input type="email" id="login-email" placeholder="admin@system.ru">
            </div>
            <div class="form-group">
                <label>Пароль</label>
                <input type="password" id="login-password" placeholder="password123">
            </div>
            <button class="btn btn-primary" style="width: 100%;" onclick="handleLogin()">Войти</button>
            <div style="margin-top: 20px; text-align: center; color: #6b7280; font-size: 14px;">
                <p>Тестовые пользователи:</p>
                <p>admin@system.ru / password123</p>
                <p>accountant@school1234.ru / password123</p>
                <p>manager@school1234.ru / password123</p>
            </div>
        </div>
    `;
}

function renderSidebar() {
    const roleNames = {
        admin: 'Администратор',
        accountant: 'Бухгалтер',
        manager: 'Руководитель'
    };
    
    const userInitials = state.user.full_name 
        ? state.user.full_name.split(' ').map(n => n[0]).join('').substring(0, 2).toUpperCase()
        : state.user.email[0].toUpperCase();
    
    return `
        <div class="sidebar">
            <div class="sidebar-header">
                <a href="#" class="sidebar-logo">
                    <div class="sidebar-logo-icon">📋</div>
                    <span>Конструктор</span>
                </a>
            </div>
            
            <div class="sidebar-nav">
                <div class="nav-section">
                    <div class="nav-section-title">Главное</div>
                    ${state.user.role !== 'manager' ? `
                        <div class="nav-item ${state.currentView === 'dashboard' ? 'active' : ''}" onclick="switchView('dashboard')">
                            <div class="nav-icon">🏠</div>
                            <span>Дашборд</span>
                        </div>
                    ` : ''}
                    ${state.user.role === 'admin' || state.user.role === 'accountant' ? `
                        <div class="nav-item ${state.currentView === 'blocks' ? 'active' : ''}" onclick="switchView('blocks')">
                            <div class="nav-icon">📄</div>
                            <span>Блоки</span>
                            ${state.blocks.length > 0 ? `<span class="nav-badge">${state.blocks.length}</span>` : ''}
                        </div>
                    ` : ''}
                    <div class="nav-item ${state.currentView === 'policies' ? 'active' : ''}" onclick="switchView('policies')">
                        <div class="nav-icon">📋</div>
                        <span>Политики</span>
                        ${state.selectedBlocks.length > 0 ? `<span class="nav-badge">${state.selectedBlocks.length}</span>` : ''}
                    </div>
                </div>
                
                ${state.user.role === 'admin' ? `
                    <div class="nav-section">
                        <div class="nav-section-title">Администрирование</div>
                        <div class="nav-item ${state.currentView === 'audit' ? 'active' : ''}" onclick="switchView('audit')">
                            <div class="nav-icon">📊</div>
                            <span>Журнал аудита</span>
                        </div>
                        <div class="nav-item ${state.currentView === 'organizations' ? 'active' : ''}" onclick="switchView('organizations')">
                            <div class="nav-icon">🏢</div>
                            <span>Организации</span>
                        </div>
                        <div class="nav-item ${state.currentView === 'users' ? 'active' : ''}" onclick="switchView('users')">
                            <div class="nav-icon">👥</div>
                            <span>Пользователи</span>
                        </div>
                    </div>
                ` : ''}
            </div>
            
            <div class="sidebar-footer">
                <div class="user-profile" onclick="showUserMenu()">
                    <div class="user-avatar">${userInitials}</div>
                    <div class="user-info">
                        <div class="user-name">${state.user.full_name || state.user.email}</div>
                        <div class="user-role">${roleNames[state.user.role]}</div>
                    </div>
                    <div style="margin-left: auto; color: rgba(255, 255, 255, 0.6);">⋮</div>
                </div>
            </div>
        </div>
    `;
}

function showUserMenu() {
    // Check if menu already exists
    const existing = document.querySelector('.user-menu-dropdown');
    if (existing) {
        existing.remove();
        return;
    }
    
    const userInitials = state.user.full_name 
        ? state.user.full_name.split(' ').map(n => n[0]).join('').substring(0, 2).toUpperCase()
        : state.user.email[0].toUpperCase();
    
    const menu = document.createElement('div');
    menu.className = 'user-menu-dropdown';
    menu.innerHTML = `
        <div class="user-menu-header">
            <div class="user-menu-avatar">${userInitials}</div>
            <div class="user-menu-name">${state.user.full_name || state.user.email}</div>
            <div class="user-menu-email">${state.user.email}</div>
        </div>
        <div class="user-menu-actions">
            <button class="user-menu-btn" onclick="showProfileSettings()">
                ⚙️ Настройки профиля
            </button>
            <button class="user-menu-btn" onclick="showHelpModal()">
                ❓ Помощь
            </button>
            <button class="user-menu-btn danger" onclick="logout()">
                🚪 Выйти
            </button>
        </div>
    `;
    
    document.body.appendChild(menu);
    
    // Close on click outside
    setTimeout(() => {
        document.addEventListener('click', function closeMenu(e) {
            if (!menu.contains(e.target) && !e.target.closest('.user-profile')) {
                menu.remove();
                document.removeEventListener('click', closeMenu);
            }
        });
    }, 10);
}

function showProfileSettings() {
    const menu = document.querySelector('.user-menu-dropdown');
    if (menu) menu.remove();
    
    showNotification('Настройки', 'Функция в разработке', 'info');
}

function showHelpModal() {
    const menu = document.querySelector('.user-menu-dropdown');
    if (menu) menu.remove();
    
    const modalContent = `
        <div style="padding: 20px;">
            <h3 style="margin-bottom: 16px;">Руководство пользователя</h3>
            <div style="color: var(--color-text-secondary); line-height: 1.8;">
                <h4 style="margin-top: 16px; margin-bottom: 8px; color: var(--color-text-primary);">Для администраторов:</h4>
                <ul style="padding-left: 20px;">
                    <li>Управление организациями и пользователями</li>
                    <li>Создание и редактирование блоков</li>
                    <li>Загрузка документов Word для анализа</li>
                    <li>Просмотр журнала аудита</li>
                </ul>
                
                <h4 style="margin-top: 16px; margin-bottom: 8px; color: var(--color-text-primary);">Для бухгалтеров:</h4>
                <ul style="padding-left: 20px;">
                    <li>Выбор блоков для создания политики</li>
                    <li>Использование автоподбора блоков</li>
                    <li>Создание учётных политик</li>
                    <li>Экспорт в Word и PDF</li>
                </ul>
                
                <h4 style="margin-top: 16px; margin-bottom: 8px; color: var(--color-text-primary);">Для руководителей:</h4>
                <ul style="padding-left: 20px;">
                    <li>Просмотр созданных политик</li>
                    <li>Утверждение политик</li>
                    <li>Скачивание документов</li>
                </ul>
                
                <h4 style="margin-top: 16px; margin-bottom: 8px; color: var(--color-text-primary);">Горячие клавиши:</h4>
                <ul style="padding-left: 20px;">
                    <li><kbd style="padding: 2px 6px; background: var(--color-surface); border-radius: 4px; font-size: 12px;">Ctrl + K</kbd> - Командная палитра (скоро)</li>
                    <li><kbd style="padding: 2px 6px; background: var(--color-surface); border-radius: 4px; font-size: 12px;">Ctrl + S</kbd> - Быстрое сохранение</li>
                    <li><kbd style="padding: 2px 6px; background: var(--color-surface); border-radius: 4px; font-size: 12px;">Esc</kbd> - Закрыть модальное окно</li>
                </ul>
            </div>
        </div>
    `;
    
    showModal('📖 Помощь', modalContent, null, 'Понятно');
}

function renderMainContent() {
    // Don't show tabs for dashboard and document processor
    if (state.currentView === 'dashboard' || state.currentView === 'document-processor') {
        return renderCurrentView();
    }
    
    return `
        <div class="main-content">
            ${renderCurrentView()}
        </div>
    `;
}

// Tabs are now in sidebar

function renderCurrentView() {
    switch (state.currentView) {
        case 'dashboard':
            return renderDashboard();
        case 'blocks':
            return renderBlocksView();
        case 'policies':
            return renderPoliciesView();
        case 'audit':
            return renderAuditView();
        case 'organizations':
            return renderOrganizationsView();
        case 'users':
            return renderUsersView();
        case 'document-processor':
            return renderDocumentProcessor();
        default:
            return renderDashboard();
    }
}

function renderOrganizationsView() {
    return `
        <div style="margin-bottom: 24px;">
            <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 24px;">
                <div>
                    <h2 style="color: var(--text-primary); font-size: 28px; font-weight: 700; margin-bottom: 8px;">Организации</h2>
                    <p style="color: var(--text-secondary);">Управление организациями в системе</p>
                </div>
                <button class="btn btn-primary" onclick="showCreateOrganizationModal()">➕ Добавить организацию</button>
            </div>
        </div>
        
        <div id="organizations-grid" class="blocks-grid">
            ${renderSkeletonCards(3)}
        </div>
    `;
}

function renderUsersView() {
    return `
        <div style="margin-bottom: 24px;">
            <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 24px;">
                <div>
                    <h2 style="color: var(--text-primary); font-size: 28px; font-weight: 700; margin-bottom: 8px;">Пользователи</h2>
                    <p style="color: var(--text-secondary);">Управление пользователями системы</p>
                </div>
                <button class="btn btn-primary" onclick="showCreateUserModal()">➕ Добавить пользователя</button>
            </div>
            
            <div style="display: flex; gap: 12px; margin-bottom: 24px; flex-wrap: wrap;">
                <select id="role-filter" class="form-select" onchange="filterUsers()" style="width: 200px;">
                    <option value="">Все роли</option>
                    <option value="admin">Администратор</option>
                    <option value="accountant">Бухгалтер</option>
                    <option value="manager">Руководитель</option>
                </select>
                <select id="org-filter" class="form-select" onchange="filterUsers()" style="width: 250px;">
                    <option value="">Все организации</option>
                </select>
                <select id="status-filter" class="form-select" onchange="filterUsers()" style="width: 150px;">
                    <option value="">Все статусы</option>
                    <option value="active">Активные</option>
                    <option value="inactive">Неактивные</option>
                </select>
            </div>
        </div>
        
        <div id="users-list">
            ${renderSkeletonCards(4)}
        </div>
    `;
}

function renderSkeletonCards(count) {
    return Array(count).fill(0).map(() => `
        <div class="skeleton-card">
            <div class="skeleton skeleton-header"></div>
            <div class="skeleton skeleton-line"></div>
            <div class="skeleton skeleton-line"></div>
            <div class="skeleton skeleton-line" style="width: 60%;"></div>
        </div>
    `).join('');
}

function renderBlocksView() {
    return `
        <div style="margin-bottom: 24px;">
            <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 24px;">
                <div>
                    <h2 style="color: var(--text-primary); font-size: 28px; font-weight: 700; margin-bottom: 8px;">Блоки учётной политики</h2>
                    <p style="color: var(--text-secondary);">Всего блоков: ${state.blocks.length}</p>
                </div>
                <div style="display: flex; gap: 12px;">
                    ${state.user.role === 'admin' ? `
                        <button class="btn btn-success" onclick="uploadDocx()">📤 Загрузить Word</button>
                        <button class="btn btn-primary" onclick="showCreateBlockModal()">➕ Создать блок</button>
                    ` : ''}
                    ${state.user.role === 'accountant' ? `
                        <button class="btn btn-primary" onclick="autoSelectBlocks()">⚡ Автоподбор</button>
                    ` : ''}
                </div>
            </div>
            
            <div class="search-container" style="margin-bottom: 24px;">
                <div class="search-input-wrapper">
                    <span class="search-icon">🔍</span>
                    <input type="text" id="search-advanced" class="search-input-advanced" placeholder="Поиск блоков по названию или содержанию...">
                    <button class="search-clear" onclick="clearSearch()">✕</button>
                </div>
            </div>
            
            <div style="display: flex; gap: 12px; margin-bottom: 16px; flex-wrap: wrap;">
                <select id="industry-filter" class="form-select" onchange="handleSearch()" style="width: 200px;">
                    <option value="">Все отрасли</option>
                    <option value="all">Все</option>
                    <option value="education">Образование</option>
                    <option value="healthcare">Здравоохранение</option>
                </select>
                <select id="accounting-filter" class="form-select" onchange="handleSearch()" style="width: 200px;">
                    <option value="">Все типы учёта</option>
                    <option value="all">Все</option>
                    <option value="budget">Бюджетный</option>
                    <option value="accounting">Бухгалтерский</option>
                </select>
            </div>
            
            <div class="chips-container" id="filter-chips" style="margin-bottom: 24px;">
                <span style="color: var(--text-secondary); font-size: 14px;">Фильтры не применены</span>
            </div>
        </div>
        
        ${state.selectedBlocks.length > 0 ? `
            <div class="selected-blocks">
                <h4>Выбрано блоков: ${state.selectedBlocks.length}</h4>
                <button class="btn btn-success" onclick="showCreatePolicyModal()">Создать политику</button>
                <button class="btn btn-secondary" onclick="clearSelection()">Очистить</button>
            </div>
        ` : ''}
        
        <div class="blocks-grid">
            ${state.blocks.map(block => `
                <div class="block-card ${state.selectedBlocks.includes(block.id) ? 'selected' : ''}" 
                     onclick="${state.user.role === 'accountant' ? `toggleBlockSelection(${block.id})` : ''}">
                    <div class="block-number">${block.block_number}</div>
                    <div class="block-title">${block.title}</div>
                    <div class="block-content">${block.content}</div>
                    <div class="block-tags">
                        <span class="tag">${block.industry === 'all' ? 'Все' : block.industry === 'education' ? 'Образование' : block.industry === 'healthcare' ? 'Здравоохранение' : block.industry}</span>
                        <span class="tag">${block.accounting_type === 'all' ? 'Все' : block.accounting_type === 'budget' ? 'Бюджетный' : 'Бухгалтерский'}</span>
                        <span class="tag">${block.status === 'approved' ? 'Утверждён' : 'Черновик'}</span>
                    </div>
                    ${state.user.role === 'admin' ? `
                        <div class="block-actions" onclick="event.stopPropagation()">
                            <button class="btn btn-primary btn-small" onclick="showEditBlockModal(${block.id})">Редактировать</button>
                            <button class="btn btn-danger btn-small" onclick="deleteBlock(${block.id})">Удалить</button>
                        </div>
                    ` : ''}
                </div>
            `).join('')}
        </div>
        
        ${renderPagination()}
    `;
}

function renderPoliciesView() {
    return `
        <div class="policies-list">
            ${state.policies.length === 0 ? '<p class="loading">Нет созданных политик</p>' : ''}
            ${state.policies.map(policy => `
                <div class="policy-card">
                    <div class="policy-header">
                        <div class="policy-title">${policy.title}</div>
                        <span class="status-badge status-${policy.status}">
                            ${policy.status === 'approved' ? 'Утверждена' : 'Черновик'}
                        </span>
                    </div>
                    <div style="color: #6b7280; font-size: 14px;">
                        <p>Организация: ${policy.organization_name || 'Не указана'}</p>
                        <p>Создал: ${policy.created_by || 'Неизвестно'}</p>
                        ${policy.approved_by ? `<p>Утвердил: ${policy.approved_by}</p>` : ''}
                    </div>
                    <div class="policy-actions">
                        <button class="btn btn-secondary btn-small" onclick="showPolicyPreview(${policy.id})">
                            👁️ Просмотр
                        </button>
                        <button class="btn btn-primary btn-small" onclick="downloadPolicy(${policy.id}, '${policy.title}')">
                            📥 Скачать
                        </button>
                        ${state.user.role === 'manager' && policy.status === 'draft' ? `
                            <button class="btn btn-success btn-small" onclick="approvePolicy(${policy.id})">
                                ✅ Утвердить
                            </button>
                        ` : ''}
                    </div>
                </div>
            `).join('')}
        </div>
        
        ${renderPagination()}
    `;
}

function renderAuditView() {
    if (!state.auditLogs || state.auditLogs.length === 0) {
        return '<div class="loading">Журнал аудита пуст</div>';
    }
    
    return `
        <div class="audit-table-container">
            <table class="audit-table">
                <thead>
                    <tr>
                        <th>Время</th>
                        <th>Пользователь</th>
                        <th>Действие</th>
                        <th>Тип</th>
                        <th>ID</th>
                        <th>IP</th>
                    </tr>
                </thead>
                <tbody>
                    ${state.auditLogs.map(log => `
                        <tr>
                            <td>${new Date(log.created_at).toLocaleString('ru-RU')}</td>
                            <td>${log.user_email || 'Система'}</td>
                            <td>${translateAction(log.action)}</td>
                            <td>${log.entity_type}</td>
                            <td>${log.entity_id || '-'}</td>
                            <td>${log.ip_address || '-'}</td>
                        </tr>
                    `).join('')}
                </tbody>
            </table>
        </div>
        
        ${renderPagination()}
    `;
}

function translateAction(action) {
    const translations = {
        'USER_LOGIN': 'Вход',
        'USER_REGISTERED': 'Регистрация',
        'BLOCK_CREATED': 'Создание блока',
        'BLOCK_UPDATED': 'Обновление блока',
        'BLOCK_DELETED': 'Удаление блока',
        'BLOCK_VERSION_CREATED': 'Создание версии',
        'DOCX_UPLOADED': 'Загрузка Word',
        'POLICY_CREATED': 'Создание политики',
        'POLICY_APPROVED': 'Утверждение политики',
        'POLICY_DELETED': 'Удаление политики',
        'POLICY_DOWNLOADED': 'Скачивание политики',
        'ORGANIZATION_CREATED': 'Создание организации',
        'USER_CREATED': 'Создание пользователя'
    };
    return translations[action] || action;
}

function renderPagination() {
    if (!state.totalPages || state.totalPages <= 1) return '';
    
    const pages = [];
    for (let i = 1; i <= state.totalPages; i++) {
        pages.push(i);
    }
    
    return `
        <div class="pagination">
            ${pages.map(page => `
                <button class="page-btn ${page === state.currentPage ? 'active' : ''}" 
                        onclick="changePage(${page})">
                    ${page}
                </button>
            `).join('')}
        </div>
    `;
}

// Обработчики
function attachLoginHandlers() {
    const passwordInput = document.getElementById('login-password');
    if (passwordInput) {
        passwordInput.addEventListener('keypress', (e) => {
            if (e.key === 'Enter') {
                handleLogin();
            }
        });
    }
}

function attachHandlers() {
    // Загрузить данные для текущего вида
    if (state.currentView === 'dashboard') {
        loadDashboardData();
    } else if (state.currentView === 'blocks') {
        if (state.blocks.length === 0) loadBlocks();
        initSearch();
    } else if (state.currentView === 'policies') {
        if (state.policies.length === 0) loadPolicies();
    } else if (state.currentView === 'audit') {
        if (!state.auditLogs || state.auditLogs.length === 0) loadAuditLog();
    } else if (state.currentView === 'organizations') {
        if (!state.organizations || state.organizations.length === 0) loadOrganizations();
    } else if (state.currentView === 'users') {
        if (!state.users || state.users.length === 0) loadUsers();
    }
}

function handleLogin() {
    const email = document.getElementById('login-email').value;
    const password = document.getElementById('login-password').value;
    login(email, password);
}

function switchView(view) {
    state.currentView = view;
    state.currentPage = 1;
    render();
}

function handleSearch() {
    const searchInput = document.getElementById('search-input') || document.getElementById('search-advanced');
    const search = searchInput ? searchInput.value : '';
    const industry = document.getElementById('industry-filter').value;
    const accountingType = document.getElementById('accounting-filter').value;
    loadBlocks(1, search, industry, accountingType);
}

function changePage(page) {
    if (state.currentView === 'blocks') {
        loadBlocks(page);
    } else if (state.currentView === 'policies') {
        loadPolicies(page);
    } else if (state.currentView === 'audit') {
        loadAuditLog(page);
    }
}

// =====================
// ORGANIZATIONS MANAGEMENT
// =====================

async function showCreateOrganizationModal() {
    const modalContent = `
        <div class="form-field">
            <label class="form-label">Название организации *</label>
            <input type="text" class="form-input" id="org-name" placeholder="ГБОУ Школа №1234" required>
        </div>
        <div class="form-field">
            <label class="form-label">ИНН *</label>
            <input type="text" class="form-input" id="org-inn" placeholder="7701234567" maxlength="12" required>
            <div class="form-helper">10 или 12 цифр</div>
        </div>
        <div class="form-field">
            <label class="form-label">КПП</label>
            <input type="text" class="form-input" id="org-kpp" placeholder="770101001" maxlength="9">
            <div class="form-helper">9 цифр (необязательно)</div>
        </div>
        <div class="form-field">
            <label class="form-label">Отрасль *</label>
            <select class="form-select" id="org-industry">
                <option value="all">Все</option>
                <option value="education">Образование</option>
                <option value="healthcare">Здравоохранение</option>
            </select>
        </div>
        <div class="form-field">
            <label class="form-label">Тип учёта *</label>
            <select class="form-select" id="org-accounting">
                <option value="budget">Бюджетный</option>
                <option value="accounting">Бухгалтерский</option>
            </select>
        </div>
    `;
    
    const result = await showModal('Создать организацию', modalContent, () => {
        const name = document.getElementById('org-name').value.trim();
        const inn = document.getElementById('org-inn').value.trim();
        const kpp = document.getElementById('org-kpp').value.trim();
        const industry = document.getElementById('org-industry').value;
        const accounting_type = document.getElementById('org-accounting').value;
        
        if (!name || !inn) {
            showError('Заполните обязательные поля');
            return false;
        }
        
        if (!/^\d{10}(\d{2})?$/.test(inn)) {
            showError('ИНН должен содержать 10 или 12 цифр');
            return false;
        }
        
        if (kpp && !/^\d{9}$/.test(kpp)) {
            showError('КПП должен содержать 9 цифр');
            return false;
        }
        
        return { name, inn, kpp: kpp || null, industry, accounting_type };
    }, 'Создать');
    
    if (result) {
        await createOrganization(result);
    }
}

async function createOrganization(data) {
    try {
        showLoading('Создание организации...');
        
        const response = await apiCall('/admin/organizations', {
            method: 'POST',
            body: JSON.stringify(data)
        });
        
        const result = await response.json();
        
        hideLoading();
        
        if (response.ok) {
            showSuccess('Организация успешно создана!');
            loadOrganizations();
        } else {
            showError(result.error || 'Ошибка создания организации');
        }
    } catch (error) {
        hideLoading();
        showError('Ошибка создания организации');
    }
}

async function showEditOrganizationModal(orgId, orgData) {
    const org = JSON.parse(orgData.replace(/&quot;/g, '"'));
    
    const modalContent = `
        <div class="form-field">
            <label class="form-label">Название организации *</label>
            <input type="text" class="form-input" id="org-name" value="${org.name}" required>
        </div>
        <div class="form-field">
            <label class="form-label">ИНН *</label>
            <input type="text" class="form-input" id="org-inn" value="${org.inn}" maxlength="12" required>
        </div>
        <div class="form-field">
            <label class="form-label">КПП</label>
            <input type="text" class="form-input" id="org-kpp" value="${org.kpp || ''}" maxlength="9">
        </div>
        <div class="form-field">
            <label class="form-label">Отрасль *</label>
            <select class="form-select" id="org-industry">
                <option value="all" ${org.industry === 'all' ? 'selected' : ''}>Все</option>
                <option value="education" ${org.industry === 'education' ? 'selected' : ''}>Образование</option>
                <option value="healthcare" ${org.industry === 'healthcare' ? 'selected' : ''}>Здравоохранение</option>
            </select>
        </div>
        <div class="form-field">
            <label class="form-label">Тип учёта *</label>
            <select class="form-select" id="org-accounting">
                <option value="budget" ${org.accounting_type === 'budget' ? 'selected' : ''}>Бюджетный</option>
                <option value="accounting" ${org.accounting_type === 'accounting' ? 'selected' : ''}>Бухгалтерский</option>
            </select>
        </div>
    `;
    
    const result = await showModal('Редактировать организацию', modalContent, () => {
        const name = document.getElementById('org-name').value.trim();
        const inn = document.getElementById('org-inn').value.trim();
        const kpp = document.getElementById('org-kpp').value.trim();
        
        if (!name || !inn) {
            showError('Заполните обязательные поля');
            return false;
        }
        
        return { 
            name, 
            inn, 
            kpp: kpp || null,
            industry: document.getElementById('org-industry').value,
            accounting_type: document.getElementById('org-accounting').value
        };
    }, 'Сохранить');
    
    if (result) {
        await updateOrganization(orgId, result);
    }
}

async function updateOrganization(orgId, data) {
    try {
        showLoading('Сохранение изменений...');
        
        const response = await apiCall(`/admin/organizations/${orgId}`, {
            method: 'PUT',
            body: JSON.stringify(data)
        });
        
        const result = await response.json();
        
        hideLoading();
        
        if (response.ok) {
            showSuccess('Организация успешно обновлена!');
            loadOrganizations();
        } else {
            showError(result.error || 'Ошибка обновления организации');
        }
    } catch (error) {
        hideLoading();
        showError('Ошибка обновления организации');
    }
}

async function deleteOrganization(orgId, orgName) {
    const confirmed = confirm(`Удалить организацию "${orgName}"?\n\nВнимание: Организация может быть удалена только если у неё нет пользователей!`);
    
    if (confirmed) {
        try {
            showLoading('Удаление организации...');
            
            const response = await apiCall(`/admin/organizations/${orgId}`, {
                method: 'DELETE'
            });
            
            const result = await response.json();
            
            hideLoading();
            
            if (response.ok) {
                showSuccess('Организация успешно удалена!');
                loadOrganizations();
            } else {
                showError(result.error || 'Ошибка удаления организации');
            }
        } catch (error) {
            hideLoading();
            showError('Ошибка удаления организации');
        }
    }
}

// =====================
// USERS MANAGEMENT
// =====================

async function showCreateUserModal() {
    // Load organizations if not loaded
    if (!state.organizations || state.organizations.length === 0) {
        await loadOrganizations();
    }
    
    const modalContent = `
        <div class="form-field">
            <label class="form-label">Email *</label>
            <input type="email" class="form-input" id="user-email" placeholder="user@example.ru" required>
        </div>
        <div class="form-field">
            <label class="form-label">Пароль *</label>
            <input type="password" class="form-input" id="user-password" placeholder="Минимум 6 символов" required>
            <div class="form-helper">Минимум 6 символов</div>
        </div>
        <div class="form-field">
            <label class="form-label">ФИО</label>
            <input type="text" class="form-input" id="user-fullname" placeholder="Иванов Иван Иванович">
        </div>
        <div class="form-field">
            <label class="form-label">Роль *</label>
            <select class="form-select" id="user-role" onchange="toggleOrgField()">
                <option value="accountant">Бухгалтер</option>
                <option value="manager">Руководитель</option>
                <option value="admin">Администратор</option>
            </select>
        </div>
        <div class="form-field" id="org-field">
            <label class="form-label">Организация *</label>
            <select class="form-select" id="user-org">
                <option value="">Выберите организацию</option>
                ${(state.organizations || []).map(org => `<option value="${org.id}">${org.name}</option>`).join('')}
            </select>
        </div>
    `;
    
    const result = await showModal('Создать пользователя', modalContent, () => {
        const email = document.getElementById('user-email').value.trim();
        const password = document.getElementById('user-password').value;
        const full_name = document.getElementById('user-fullname').value.trim();
        const role = document.getElementById('user-role').value;
        const organization_id = document.getElementById('user-org').value;
        
        if (!email || !password) {
            showError('Заполните обязательные поля');
            return false;
        }
        
        if (password.length < 6) {
            showError('Пароль должен содержать минимум 6 символов');
            return false;
        }
        
        if (role !== 'admin' && !organization_id) {
            showError('Выберите организацию');
            return false;
        }
        
        return { 
            email, 
            password, 
            full_name: full_name || null,
            role,
            organization_id: organization_id ? parseInt(organization_id) : null
        };
    }, 'Создать');
    
    if (result) {
        await createUser(result);
    }
}

function toggleOrgField() {
    const role = document.getElementById('user-role').value;
    const orgField = document.getElementById('org-field');
    if (orgField) {
        orgField.style.display = role === 'admin' ? 'none' : 'block';
    }
}

async function createUser(data) {
    try {
        showLoading('Создание пользователя...');
        
        const response = await apiCall('/admin/users', {
            method: 'POST',
            body: JSON.stringify(data)
        });
        
        const result = await response.json();
        
        hideLoading();
        
        if (response.ok) {
            showSuccess('Пользователь успешно создан!');
            loadUsers();
        } else {
            showError(result.error || 'Ошибка создания пользователя');
        }
    } catch (error) {
        hideLoading();
        showError('Ошибка создания пользователя');
    }
}

async function showEditUserModal(userId, userData) {
    const user = JSON.parse(userData.replace(/&quot;/g, '"'));
    
    if (!state.organizations || state.organizations.length === 0) {
        await loadOrganizations();
    }
    
    const modalContent = `
        <div class="form-field">
            <label class="form-label">Email *</label>
            <input type="email" class="form-input" id="user-email" value="${user.email}" required>
        </div>
        <div class="form-field">
            <label class="form-label">ФИО</label>
            <input type="text" class="form-input" id="user-fullname" value="${user.full_name || ''}">
        </div>
        <div class="form-field">
            <label class="form-label">Роль *</label>
            <select class="form-select" id="user-role" onchange="toggleOrgField()">
                <option value="accountant" ${user.role === 'accountant' ? 'selected' : ''}>Бухгалтер</option>
                <option value="manager" ${user.role === 'manager' ? 'selected' : ''}>Руководитель</option>
                <option value="admin" ${user.role === 'admin' ? 'selected' : ''}>Администратор</option>
            </select>
        </div>
        <div class="form-field" id="org-field" style="display: ${user.role === 'admin' ? 'none' : 'block'}">
            <label class="form-label">Организация</label>
            <select class="form-select" id="user-org">
                <option value="">Без организации</option>
                ${(state.organizations || []).map(org => `<option value="${org.id}" ${user.organization_id === org.id ? 'selected' : ''}>${org.name}</option>`).join('')}
            </select>
        </div>
        <div class="form-field">
            <label class="form-label">Новый пароль</label>
            <input type="password" class="form-input" id="user-password" placeholder="Оставьте пустым, чтобы не менять">
            <div class="form-helper">Минимум 6 символов</div>
        </div>
    `;
    
    const result = await showModal('Редактировать пользователя', modalContent, () => {
        const email = document.getElementById('user-email').value.trim();
        const password = document.getElementById('user-password').value;
        
        if (!email) {
            showError('Email обязателен');
            return false;
        }
        
        if (password && password.length < 6) {
            showError('Пароль должен содержать минимум 6 символов');
            return false;
        }
        
        const full_name = document.getElementById('user-fullname').value.trim();
        const role = document.getElementById('user-role').value;
        const organization_id = document.getElementById('user-org').value;
        
        return { 
            email, 
            password: password || undefined,
            full_name: full_name || null,
            role,
            organization_id: organization_id ? parseInt(organization_id) : null
        };
    }, 'Сохранить');
    
    if (result) {
        await updateUser(userId, result);
    }
}

async function updateUser(userId, data) {
    try {
        showLoading('Сохранение изменений...');
        
        const response = await apiCall(`/admin/users/${userId}`, {
            method: 'PUT',
            body: JSON.stringify(data)
        });
        
        const result = await response.json();
        
        hideLoading();
        
        if (response.ok) {
            showSuccess('Пользователь успешно обновлён!');
            loadUsers();
        } else {
            showError(result.error || 'Ошибка обновления пользователя');
        }
    } catch (error) {
        hideLoading();
        showError('Ошибка обновления пользователя');
    }
}

async function toggleUserStatus(userId, currentStatus) {
    const action = currentStatus ? 'деактивировать' : 'активировать';
    const confirmed = confirm(`Вы уверены, что хотите ${action} этого пользователя?`);
    
    if (confirmed) {
        try {
            showLoading('Изменение статуса...');
            
            const response = await apiCall(`/admin/users/${userId}/status`, {
                method: 'PATCH'
            });
            
            const result = await response.json();
            
            hideLoading();
            
            if (response.ok) {
                showSuccess(`Пользователь успешно ${currentStatus ? 'деактивирован' : 'активирован'}!`);
                loadUsers();
            } else {
                showError(result.error || 'Ошибка изменения статуса');
            }
        } catch (error) {
            hideLoading();
            showError('Ошибка изменения статуса');
        }
    }
}

function clearSelection() {
    state.selectedBlocks = [];
    render();
}

async function showCreateBlockModal() {
    const modalContent = `
        <div class="form-field">
            <label class="form-label">Номер блока *</label>
            <input type="text" class="form-input" id="block-number" placeholder="1.2.3" required>
            <div class="form-helper">Формат: 1, 1.1, 1.2.3 и т.д.</div>
        </div>
        <div class="form-field">
            <label class="form-label">Заголовок *</label>
            <input type="text" class="form-input" id="block-title" placeholder="Название блока" required>
        </div>
        <div class="form-field">
            <label class="form-label">Содержание *</label>
            <textarea class="form-textarea" id="block-content" placeholder="Подробное описание блока" required></textarea>
        </div>
        <div class="form-field">
            <label class="form-label">Раздел</label>
            <input type="text" class="form-input" id="block-section" placeholder="Название раздела">
        </div>
        <div class="form-field">
            <label class="form-label">Подраздел</label>
            <input type="text" class="form-input" id="block-subsection" placeholder="Название подраздела">
        </div>
        <div class="form-field">
            <label class="form-label">Отрасль *</label>
            <select class="form-select" id="block-industry">
                <option value="all">Все</option>
                <option value="education">Образование</option>
                <option value="healthcare">Здравоохранение</option>
            </select>
        </div>
        <div class="form-field">
            <label class="form-label">Тип учёта *</label>
            <select class="form-select" id="block-accounting-type">
                <option value="all">Все</option>
                <option value="budget">Бюджетный</option>
                <option value="accounting">Бухгалтерский</option>
            </select>
        </div>
        <div class="form-field">
            <label class="form-label">Статус</label>
            <select class="form-select" id="block-status">
                <option value="draft">Черновик</option>
                <option value="approved">Утверждён</option>
            </select>
        </div>
    `;
    
    const result = await showModal('Создать блок', modalContent, () => {
        const blockNumber = document.getElementById('block-number').value.trim();
        const title = document.getElementById('block-title').value.trim();
        const content = document.getElementById('block-content').value.trim();
        
        if (!blockNumber || !title || !content) {
            showError('Заполните обязательные поля');
            return false;
        }
        
        return {
            block_number: blockNumber,
            title: title,
            content: content,
            section: document.getElementById('block-section').value.trim() || null,
            subsection: document.getElementById('block-subsection').value.trim() || null,
            industry: document.getElementById('block-industry').value,
            accounting_type: document.getElementById('block-accounting-type').value,
            status: document.getElementById('block-status').value
        };
    });
    
    if (result) {
        createBlock(result);
    }
}

async function showEditBlockModal(blockId) {
    try {
        const response = await apiCall(`/blocks/${blockId}`);
        const block = await response.json();
        
        if (!response.ok) {
            showError('Ошибка загрузки блока');
            return;
        }
        
        const title = prompt('Заголовок блока:', block.title);
        if (title === null) return;
        
        const content = prompt('Содержание блока:', block.content);
        if (content === null) return;
        
        const section = prompt('Раздел:', block.section || '') || null;
        const subsection = prompt('Подраздел:', block.subsection || '') || null;
        
        const industry = prompt('Отрасль (all/education/healthcare):', block.industry) || block.industry;
        const accountingType = prompt('Тип учёта (all/budget/accounting):', block.accounting_type) || block.accounting_type;
        const status = prompt('Статус (draft/approved):', block.status) || block.status;
        
        updateBlock(blockId, {
            title: title,
            content: content,
            section: section,
            subsection: subsection,
            industry: industry,
            accounting_type: accountingType,
            status: status
        });
    } catch (error) {
        showError('Ошибка загрузки блока');
    }
}

async function showCreatePolicyModal() {
    let modalContent = `
        <div class="form-field">
            <label class="form-label">Название учётной политики *</label>
            <input type="text" class="form-input" id="policy-title" placeholder="Учётная политика на 2025 год" required>
            <div class="form-helper">Выбрано блоков: ${state.selectedBlocks.length}</div>
        </div>
    `;
    
    if (state.user.role === 'admin') {
        modalContent += `
            <div class="form-field">
                <label class="form-label">Организация *</label>
                <select class="form-select" id="policy-org">
                    <option value="">Выберите организацию</option>
                    <option value="1">ГБОУ Школа №1234</option>
                    <option value="2">ГБУЗ Городская больница №5</option>
                    <option value="3">Департамент образования города Москвы</option>
                </select>
            </div>
        `;
    }
    
    const result = await showModal('Создать учётную политику', modalContent, () => {
        const title = document.getElementById('policy-title').value.trim();
        
        if (!title) {
            showError('Введите название политики');
            return false;
        }
        
        let organizationId = null;
        if (state.user.role === 'admin') {
            organizationId = parseInt(document.getElementById('policy-org').value);
            if (!organizationId) {
                showError('Выберите организацию');
                return false;
            }
        }
        
        return { title, organizationId };
    });
    
    if (result) {
        createPolicy(result.title, state.selectedBlocks, result.organizationId);
    }
}
