/* Продвинутый функционал */

// =====================
// DARK MODE TOGGLE
// =====================

function initThemeToggle() {
    const savedTheme = localStorage.getItem('theme') || 'dark';
    document.body.classList.toggle('light-mode', savedTheme === 'light');
}

function toggleTheme(theme) {
    document.body.classList.toggle('light-mode', theme === 'light');
    localStorage.setItem('theme', theme);
}

// =====================
// SIDEBAR NAVIGATION
// =====================

function toggleSidebar() {
    const sidebar = document.querySelector('.sidebar');
    sidebar.classList.toggle('collapsed');
}

// =====================
// SEARCH AUTOCOMPLETE
// =====================

let searchTimeout;
const searchSuggestions = [];

function initSearch() {
    const searchInput = document.getElementById('search-advanced');
    if (!searchInput) return;
    
    searchInput.addEventListener('input', (e) => {
        clearTimeout(searchTimeout);
        const query = e.target.value.trim();
        
        if (query.length < 2) {
            hideSuggestions();
            return;
        }
        
        searchTimeout = setTimeout(() => {
            searchBlocks(query);
        }, 300);
    });
    
    // Close suggestions when clicking outside
    document.addEventListener('click', (e) => {
        if (!e.target.closest('.search-container')) {
            hideSuggestions();
        }
    });
}

async function searchBlocks(query) {
    try {
        const response = await apiCall(`/blocks?search=${encodeURIComponent(query)}&per_page=5`);
        const data = await response.json();
        
        if (response.ok && data.blocks.length > 0) {
            showSuggestions(data.blocks);
        } else {
            hideSuggestions();
        }
    } catch (error) {
        console.error('Search error:', error);
    }
}

function showSuggestions(blocks) {
    let container = document.querySelector('.search-suggestions');
    
    if (!container) {
        container = document.createElement('div');
        container.className = 'search-suggestions';
        document.querySelector('.search-container').appendChild(container);
    }
    
    container.innerHTML = blocks.map(block => `
        <div class="suggestion-item" onclick="selectBlock(${block.id})">
            <div class="suggestion-icon">${block.block_number}</div>
            <div class="suggestion-content">
                <div class="suggestion-title">${block.title}</div>
                <div class="suggestion-subtitle">${block.content.substring(0, 80)}...</div>
            </div>
        </div>
    `).join('');
}

function hideSuggestions() {
    const container = document.querySelector('.search-suggestions');
    if (container) {
        container.remove();
    }
}

function selectBlock(blockId) {
    hideSuggestions();
    toggleBlockSelection(blockId);
    document.getElementById('search-advanced').value = '';
}

function clearSearch() {
    document.getElementById('search-advanced').value = '';
    hideSuggestions();
}

// =====================
// DRAG AND DROP
// =====================

let draggedElement = null;
let draggedData = null;

function initDragAndDrop() {
    // Will be initialized when blocks are rendered
}

function makeDraggable(element, data) {
    element.draggable = true;
    element.classList.add('draggable');
    
    element.addEventListener('dragstart', (e) => {
        draggedElement = element;
        draggedData = data;
        element.classList.add('dragging');
        e.dataTransfer.effectAllowed = 'move';
    });
    
    element.addEventListener('dragend', () => {
        element.classList.remove('dragging');
        draggedElement = null;
        draggedData = null;
    });
}

function makeDropZone(element, onDrop) {
    element.addEventListener('dragover', (e) => {
        e.preventDefault();
        element.classList.add('drag-over');
        e.dataTransfer.dropEffect = 'move';
    });
    
    element.addEventListener('dragleave', () => {
        element.classList.remove('drag-over');
    });
    
    element.addEventListener('drop', (e) => {
        e.preventDefault();
        element.classList.remove('drag-over');
        if (draggedData && onDrop) {
            onDrop(draggedData);
        }
    });
}

// =====================
// CONFETTI ANIMATION
// =====================

function showConfetti() {
    const colors = ['#2563eb', '#8b5cf6', '#10b981', '#f59e0b', '#ef4444'];
    const confettiCount = 50;
    
    for (let i = 0; i < confettiCount; i++) {
        setTimeout(() => {
            const confetti = document.createElement('div');
            confetti.className = 'confetti';
            confetti.style.left = Math.random() * window.innerWidth + 'px';
            confetti.style.top = '-10px';
            confetti.style.background = colors[Math.floor(Math.random() * colors.length)];
            confetti.style.transform = `rotate(${Math.random() * 360}deg)`;
            
            document.body.appendChild(confetti);
            
            setTimeout(() => confetti.remove(), 3000);
        }, i * 30);
    }
}

// =====================
// DASHBOARD STATS
// =====================

async function loadDashboardStats() {
    try {
        // Загружаем основные данные если еще не загружены
        const promises = [];
        
        if (state.blocks.length === 0) {
            promises.push(loadBlocks());
        }
        if (state.policies.length === 0) {
            promises.push(loadPolicies());
        }
        if (state.user.role === 'admin') {
            if (!state.organizations || state.organizations.length === 0) {
                promises.push(loadOrganizations());
            }
            if (!state.users || state.users.length === 0) {
                promises.push(loadUsers());
            }
            if (!state.auditLogs || state.auditLogs.length === 0) {
                promises.push(loadAuditLog());
            }
        }
        
        await Promise.all(promises);
        
        // Обновляем статистику
        state.dashboardStats = {
            blocks: state.blocks.length,
            policies: state.policies.length,
            organizations: state.organizations?.length || 0,
            users: state.users?.length || 0
        };
        
        return state.dashboardStats;
    } catch (error) {
        console.error('Error loading dashboard stats:', error);
        return { blocks: 0, policies: 0, organizations: 0, users: 0 };
    }
}

function renderDashboard() {
    const stats = state.dashboardStats || {
        blocks: state.blocks.length,
        policies: state.policies.length,
        organizations: state.organizations?.length || 0,
        users: state.users?.length || 0
    };
    
    return `
        <div class="dashboard-sber">
            <!-- Welcome Header -->
            <div class="mb-xl">
                <h1 style="font-size: 32px; font-weight: 600; color: var(--text-primary); margin-bottom: 8px;">
                    Главная
                </h1>
                <p style="font-size: 16px; color: var(--text-secondary);">
                    Добро пожаловать, ${state.user.full_name || state.user.email}
                </p>
            </div>
            
            <!-- Stats Grid -->
            <div class="stats-grid mb-xl">
                <div class="stat-card">
                    <div class="stat-label">Блоков в системе</div>
                    <div class="stat-value">${stats.blocks}</div>
                    <div class="stat-change">
                        <span style="color: var(--text-secondary);">Всего доступно</span>
                    </div>
                </div>
                
                <div class="stat-card">
                    <div class="stat-label">Учётных политик</div>
                    <div class="stat-value">${stats.policies}</div>
                    <div class="stat-change">
                        <span style="color: var(--text-secondary);">Создано</span>
                    </div>
                </div>
                
                ${state.user.role === 'admin' ? `
                    <div class="stat-card">
                        <div class="stat-label">Организаций</div>
                        <div class="stat-value">${stats.organizations}</div>
                        <div class="stat-change">
                            <span style="color: var(--text-secondary);">Зарегистрировано</span>
                        </div>
                    </div>
                    
                    <div class="stat-card">
                        <div class="stat-label">Пользователей</div>
                        <div class="stat-value">${stats.users}</div>
                        <div class="stat-change">
                            <span style="color: var(--text-secondary);">Активных</span>
                        </div>
                    </div>
                ` : state.user.role === 'accountant' ? `
                    <div class="stat-card">
                        <div class="stat-label">Выбрано блоков</div>
                        <div class="stat-value">${state.selectedBlocks.length}</div>
                        <div class="stat-change ${state.selectedBlocks.length > 0 ? 'positive' : ''}">
                            <span style="color: ${state.selectedBlocks.length > 0 ? 'var(--success)' : 'var(--text-secondary)'};">
                                ${state.selectedBlocks.length > 0 ? 'В работе' : 'Не выбрано'}
                            </span>
                        </div>
                    </div>
                ` : ''}
            </div>
            
            <!-- Quick Actions -->
            <div class="card mb-xl">
                <div class="card-header">
                    <h3 class="card-title">Быстрые действия</h3>
                    <p class="card-subtitle">Часто используемые функции</p>
                </div>
                <div style="display: grid; grid-template-columns: repeat(auto-fit, minmax(200px, 1fr)); gap: 16px;">
                    ${state.user.role === 'admin' ? `
                        <button class="btn btn-secondary" onclick="switchView('blocks')" style="justify-content: flex-start; padding: 20px; height: auto;">
                            <span style="font-size: 28px;">📄</span>
                            <div style="text-align: left; flex: 1;">
                                <div style="font-weight: 600; margin-bottom: 4px;">Блоки</div>
                                <div style="font-size: 12px; color: var(--text-secondary); font-weight: 400;">Управление блоками</div>
                            </div>
                        </button>
                        <button class="btn btn-secondary" onclick="uploadDocx()" style="justify-content: flex-start; padding: 20px; height: auto;">
                            <span style="font-size: 28px;">📤</span>
                            <div style="text-align: left; flex: 1;">
                                <div style="font-weight: 600; margin-bottom: 4px;">Загрузить Word</div>
                                <div style="font-size: 12px; color: var(--text-secondary); font-weight: 400;">Обработка документов</div>
                            </div>
                        </button>
                        <button class="btn btn-secondary" onclick="switchView('organizations')" style="justify-content: flex-start; padding: 20px; height: auto;">
                            <span style="font-size: 28px;">🏢</span>
                            <div style="text-align: left; flex: 1;">
                                <div style="font-weight: 600; margin-bottom: 4px;">Организации</div>
                                <div style="font-size: 12px; color: var(--text-secondary); font-weight: 400;">Управление</div>
                            </div>
                        </button>
                        <button class="btn btn-secondary" onclick="switchView('users')" style="justify-content: flex-start; padding: 20px; height: auto;">
                            <span style="font-size: 28px;">👥</span>
                            <div style="text-align: left; flex: 1;">
                                <div style="font-weight: 600; margin-bottom: 4px;">Пользователи</div>
                                <div style="font-size: 12px; color: var(--text-secondary); font-weight: 400;">Управление</div>
                            </div>
                        </button>
                    ` : state.user.role === 'accountant' ? `
                        <button class="btn btn-secondary" onclick="switchView('blocks')" style="justify-content: flex-start; padding: 20px; height: auto;">
                            <span style="font-size: 28px;">📄</span>
                            <div style="text-align: left; flex: 1;">
                                <div style="font-weight: 600; margin-bottom: 4px;">Выбрать блоки</div>
                                <div style="font-size: 12px; color: var(--text-secondary); font-weight: 400;">Создание политики</div>
                            </div>
                        </button>
                        <button class="btn btn-primary" onclick="switchView('blocks'); setTimeout(() => autoSelectBlocks(), 500)" style="justify-content: flex-start; padding: 20px; height: auto;">
                            <span style="font-size: 28px;">⚡</span>
                            <div style="text-align: left; flex: 1;">
                                <div style="font-weight: 600; margin-bottom: 4px;">Автоподбор</div>
                                <div style="font-size: 12px; opacity: 0.9; font-weight: 400;">Умный выбор блоков</div>
                            </div>
                        </button>
                        <button class="btn btn-secondary" onclick="switchView('policies')" style="justify-content: flex-start; padding: 20px; height: auto;">
                            <span style="font-size: 28px;">📋</span>
                            <div style="text-align: left; flex: 1;">
                                <div style="font-weight: 600; margin-bottom: 4px;">Мои политики</div>
                                <div style="font-size: 12px; color: var(--text-secondary); font-weight: 400;">Просмотр</div>
                            </div>
                        </button>
                    ` : `
                        <button class="btn btn-secondary" onclick="switchView('policies')" style="justify-content: flex-start; padding: 20px; height: auto;">
                            <span style="font-size: 28px;">📋</span>
                            <div style="text-align: left; flex: 1;">
                                <div style="font-weight: 600; margin-bottom: 4px;">Политики</div>
                                <div style="font-size: 12px; color: var(--text-secondary); font-weight: 400;">Утверждение</div>
                            </div>
                        </button>
                    `}
                </div>
            </div>
            
            <!-- Recent Activity for Admin -->
            ${state.user.role === 'admin' && state.auditLogs && state.auditLogs.length > 0 ? `
                <div class="card">
                    <div class="card-header">
                        <h3 class="card-title">Последняя активность</h3>
                        <p class="card-subtitle">Недавние действия в системе</p>
                    </div>
                    <div class="table-container">
                        <table>
                            <thead>
                                <tr>
                                    <th>Время</th>
                                    <th>Пользователь</th>
                                    <th>Действие</th>
                                </tr>
                            </thead>
                            <tbody>
                                ${state.auditLogs.slice(0, 5).map(log => `
                                    <tr>
                                        <td>${new Date(log.created_at).toLocaleString('ru-RU', { 
                                            day: '2-digit', 
                                            month: '2-digit', 
                                            hour: '2-digit', 
                                            minute: '2-digit' 
                                        })}</td>
                                        <td>${log.user_email || 'Система'}</td>
                                        <td>${translateAction(log.action)}</td>
                                    </tr>
                                `).join('')}
                            </tbody>
                        </table>
                    </div>
                </div>
            ` : ''}
        </div>
    `;
}

function renderSkeletonStats() {
    return `
        ${[1, 2, 3, 4].map(() => `
            <div class="skeleton-card">
                <div class="skeleton skeleton-header"></div>
                <div class="skeleton skeleton-line"></div>
            </div>
        `).join('')}
    `;
}

function renderSkeletonTimeline() {
    return `
        ${[1, 2, 3].map(() => `
            <div class="timeline-item">
                <div class="timeline-dot"></div>
                <div class="timeline-content">
                    <div class="skeleton skeleton-line" style="width: 30%; height: 12px; margin-bottom: 8px;"></div>
                    <div class="skeleton skeleton-line" style="width: 80%; height: 14px; margin-bottom: 4px;"></div>
                    <div class="skeleton skeleton-line" style="width: 60%; height: 12px;"></div>
                </div>
            </div>
        `).join('')}
    `;
}

async function loadDashboardData() {
    const stats = await loadDashboardStats();
    
    // Update stats
    const statsGrid = document.getElementById('stats-grid');
    if (statsGrid) {
        statsGrid.innerHTML = `
            <div class="stat-card">
                <div class="stat-header">
                    <div class="stat-icon">📄</div>
                    <div class="stat-trend up">↑ 12%</div>
                </div>
                <div class="stat-value">${stats.blocks}</div>
                <div class="stat-label">Всего блоков</div>
            </div>
            
            <div class="stat-card">
                <div class="stat-header">
                    <div class="stat-icon">📋</div>
                    <div class="stat-trend up">↑ 8%</div>
                </div>
                <div class="stat-value">${stats.policies}</div>
                <div class="stat-label">Учётных политик</div>
            </div>
            
            ${state.user.role === 'admin' ? `
                <div class="stat-card">
                    <div class="stat-header">
                        <div class="stat-icon">🏢</div>
                        <div class="stat-trend up">↑ 3%</div>
                    </div>
                    <div class="stat-value">${stats.organizations}</div>
                    <div class="stat-label">Организаций</div>
                </div>
                
                <div class="stat-card">
                    <div class="stat-header">
                        <div class="stat-icon">📊</div>
                        <div class="stat-trend up">↑ 24%</div>
                    </div>
                    <div class="stat-value">${stats.auditLogs}</div>
                    <div class="stat-label">Записей в журнале</div>
                </div>
            ` : `
                <div class="stat-card">
                    <div class="stat-header">
                        <div class="stat-icon">✅</div>
                        <div class="stat-trend up">↑ 5%</div>
                    </div>
                    <div class="stat-value">${stats.selectedBlocks || 0}</div>
                    <div class="stat-label">Выбрано блоков</div>
                </div>
            `}
        `;
    }
    
    // Load recent actions if admin
    if (state.user.role === 'admin') {
        loadRecentActions();
    }
}

async function loadRecentActions() {
    try {
        const response = await apiCall('/admin/audit-log?per_page=5');
        const data = await response.json();
        
        const container = document.getElementById('recent-actions');
        if (container && data.logs) {
            container.innerHTML = data.logs.map(log => `
                <div class="timeline-item">
                    <div class="timeline-dot"></div>
                    <div class="timeline-content">
                        <div class="timeline-date">${new Date(log.created_at).toLocaleString('ru-RU')}</div>
                        <div class="timeline-title">${translateAction(log.action)}</div>
                        <div class="timeline-description">${log.user_email || 'Система'}</div>
                    </div>
                </div>
            `).join('');
        }
    } catch (error) {
        console.error('Error loading recent actions:', error);
    }
}

// =====================
// PREVIEW MODAL
// =====================

async function showPolicyPreview(policyId) {
    try {
        showLoading('Загрузка предпросмотра...');
        
        const response = await apiCall(`/policies/${policyId}`);
        const data = await response.json();
        
        hideLoading();
        
        if (!response.ok) {
            showError(data.error || 'Ошибка загрузки');
            return;
        }
        
        const modalContent = `
            <div style="max-height: 60vh; overflow-y: auto;">
                <h3 style="color: var(--primary-color); margin-bottom: 16px;">${data.title}</h3>
                <div style="color: var(--text-secondary); margin-bottom: 24px;">
                    <p><strong>Организация:</strong> ${data.organization_name}</p>
                    <p><strong>Статус:</strong> ${data.status === 'approved' ? 'Утверждена' : 'Черновик'}</p>
                    <p><strong>Блоков:</strong> ${data.blocks.length}</p>
                </div>
                
                <h4 style="color: var(--text-primary); margin-bottom: 16px;">Содержание:</h4>
                <div class="timeline">
                    ${data.blocks.map((block, index) => `
                        <div class="timeline-item">
                            <div class="timeline-dot"></div>
                            <div class="timeline-content">
                                <div class="timeline-title">${block.block_number}. ${block.title}</div>
                                <div class="timeline-description">${block.content.substring(0, 150)}...</div>
                            </div>
                        </div>
                    `).join('')}
                </div>
            </div>
        `;
        
        await showModal('Предпросмотр политики', modalContent, null, 'Закрыть');
    } catch (error) {
        hideLoading();
        showError('Ошибка загрузки предпросмотра');
    }
}

// =====================
// FILTER CHIPS
// =====================

const activeFilters = {
    industry: [],
    accounting_type: [],
    status: []
};

function addFilterChip(type, value, label) {
    if (!activeFilters[type].includes(value)) {
        activeFilters[type].push(value);
        renderFilterChips();
        applyFilters();
    }
}

function removeFilterChip(type, value) {
    activeFilters[type] = activeFilters[type].filter(v => v !== value);
    renderFilterChips();
    applyFilters();
}

function renderFilterChips() {
    const container = document.getElementById('filter-chips');
    if (!container) return;
    
    const allChips = [];
    
    Object.entries(activeFilters).forEach(([type, values]) => {
        values.forEach(value => {
            const labels = {
                all: 'Все',
                education: 'Образование',
                healthcare: 'Здравоохранение',
                budget: 'Бюджетный',
                accounting: 'Бухгалтерский',
                draft: 'Черновик',
                approved: 'Утверждён'
            };
            
            allChips.push(`
                <div class="chip">
                    <span>${labels[value] || value}</span>
                    <button class="chip-remove" onclick="removeFilterChip('${type}', '${value}')">×</button>
                </div>
            `);
        });
    });
    
    container.innerHTML = allChips.length > 0 
        ? allChips.join('') 
        : '<span style="color: var(--text-secondary); font-size: 14px;">Фильтры не применены</span>';
}

function applyFilters() {
    // Apply filters to current view
    if (state.currentView === 'blocks') {
        loadBlocks();
    }
}

// =====================
// INITIALIZATION
// =====================

document.addEventListener('DOMContentLoaded', () => {
    initThemeToggle();
    initSearch();
    initDragAndDrop();
});
