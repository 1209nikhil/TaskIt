import { onAuthStateChanged } from "firebase/auth";
import { auth } from "./firebase.js";
import { createTask, subscribeToTasks, updateTask, deleteTask } from "./database.js";

const taskModal = document.getElementById('taskModal');
const taskList = document.getElementById('task-list');
const sidebar = document.getElementById('sidebar');
const sidebarToggle = document.getElementById('sidebarToggle');
const emptyState = document.getElementById('empty-state');
const taskForm = document.getElementById('taskForm');
const pageTitle = document.getElementById('page-title');
const deleteModal = document.getElementById('deleteModal');

let pendingDeleteId = null;
let unsubscribe = null;
let currentUser = null;

const appState = {
    tasks: [],
    filters: { priority: 'all', status: 'all', date: 'all', category: 'all' },
    sort: 'date-asc',
    searchQuery: '',
    isLoading: true,
    editingTaskId: null
};

// Escape HTML to prevent XSS attacks
function escapeHtml(text) {
    if (!text) return '';
    const div = document.createElement('div');
    div.textContent = text;
    return div.innerHTML;
}

document.addEventListener('DOMContentLoaded', () => {
    window.filterTasks = filterTasks;
    window.handleSearch = handleSearch;
    window.handleSort = handleSort;
    window.openModal = openModal;
    window.closeModal = closeModal;
    window.saveTask = saveTask;
    window.openDeleteModal = openDeleteModal;
    window.closeDeleteModal = closeDeleteModal;
    window.confirmDelete = confirmDelete;
    window.cycleStatus = cycleStatus;
    window.addSubtask = addSubtask;
    window.toggleProfileDropdown = toggleProfileDropdown;
    window.deleteTask = (id) => openDeleteModal(id);

    onAuthStateChanged(auth, (user) => {
        if (user) {
            currentUser = user;
            console.log("App: User authenticated, fetching tasks for", user.uid);
            setupRealtimeListener(user.uid);
        } else {
            currentUser = null;
            appState.tasks = [];
            renderApp();
            if (unsubscribe) unsubscribe();
        }
    });

    renderApp();

    if (sidebarToggle) {
        sidebarToggle.addEventListener('click', () => sidebar.classList.toggle('active'));
    }

    window.addEventListener('click', (e) => {
        if (e.target === taskModal) closeModal();
        if (e.target === deleteModal) closeDeleteModal();
    });
});

function filterTasks(filterType, element) {
    if (element) {
        document.querySelectorAll('.nav-item').forEach(el => el.classList.remove('active'));
        element.classList.add('active');
    }

    appState.filters = { priority: 'all', status: 'all', date: 'all', category: 'all' };

    if (['high', 'medium', 'low'].includes(filterType)) {
        appState.filters.priority = filterType;
        updatePageTitle(`${filterType.charAt(0).toUpperCase() + filterType.slice(1)} Priority`);
    } else if (['todo', 'inprogress', 'completed'].includes(filterType)) {
        appState.filters.status = filterType;
        updatePageTitle(formatStatus(filterType));
    } else if (['today', 'upcoming'].includes(filterType)) {
        appState.filters.date = filterType;
        updatePageTitle(filterType === 'today' ? "Today's Tasks" : "Upcoming Tasks");
    } else if (['Work', 'Personal'].includes(filterType)) {
        appState.filters.category = filterType;
        updatePageTitle(filterType);
    } else {
        updatePageTitle("All Tasks");
    }

    renderApp();
}

function handleSearch(query) {
    appState.searchQuery = query;
    renderApp();
}

function handleSort(sortValue) {
    appState.sort = sortValue;
    renderApp();
}

function updatePageTitle(title) {
    if (pageTitle) pageTitle.innerText = title;
}

function renderApp() {
    renderTaskList();
    updateStats();
}

function setupRealtimeListener(uid) {
    if (unsubscribe) unsubscribe();

    unsubscribe = subscribeToTasks(uid, (tasks) => {
        appState.tasks = tasks;
        console.log("Tasks synced from Realtime Database:", appState.tasks.length);
        renderApp();
    });
}

function renderTaskList() {
    taskList.innerHTML = '';

    let filtered = appState.tasks.filter(task => {
        const matchesSearch = (task.title?.toLowerCase().includes(appState.searchQuery.toLowerCase()) ||
            task.description?.toLowerCase().includes(appState.searchQuery.toLowerCase()));
        if (!matchesSearch) return false;

        if (appState.filters.priority !== 'all' && task.priority !== appState.filters.priority) return false;
        if (appState.filters.status !== 'all' && task.status !== appState.filters.status) return false;
        if (appState.filters.category !== 'all' && task.category !== appState.filters.category) return false;

        const taskDate = new Date(task.dueDate);
        const today = new Date();
        today.setHours(0, 0, 0, 0);
        taskDate.setHours(0, 0, 0, 0);

        if (appState.filters.date === 'today') {
            if (taskDate.getTime() !== today.getTime()) return false;
        } else if (appState.filters.date === 'upcoming') {
            if (taskDate.getTime() <= today.getTime()) return false;
        }

        return true;
    });

    const priorityMap = { 'high': 3, 'medium': 2, 'low': 1 };

    filtered.sort((a, b) => {
        if (appState.sort === 'date-asc') return new Date(a.dueDate) - new Date(b.dueDate);
        if (appState.sort === 'date-desc') return new Date(b.dueDate) - new Date(a.dueDate);
        if (appState.sort === 'priority-high') return priorityMap[b.priority] - priorityMap[a.priority];
        if (appState.sort === 'priority-low') return priorityMap[a.priority] - priorityMap[b.priority];
        return 0;
    });

    if (filtered.length === 0) {
        emptyState.style.display = 'block';
        return;
    }

    emptyState.style.display = 'none';

    filtered.forEach(task => {
        const subtasks = task.subtasks || [];
        const completedSubtasks = subtasks.filter(st => st.completed).length;
        const totalSubtasks = subtasks.length;

        const startDate = new Date(task.dueDate).toLocaleDateString();
        const endDate = task.endDate ? new Date(task.endDate).toLocaleDateString() : null;
        const dateDisplay = endDate ? `${startDate} - ${endDate}` : startDate;

        // Build card using DOM methods to prevent XSS
        const card = document.createElement('div');
        card.className = `task-card priority-${escapeHtml(task.priority)}`;

        const header = document.createElement('div');
        header.className = 'task-header';

        const badge = document.createElement('span');
        badge.className = `badge badge-${escapeHtml(task.priority)}`;
        badge.textContent = task.priority.charAt(0).toUpperCase() + task.priority.slice(1);

        const actions = document.createElement('div');
        actions.className = 'task-actions';

        const editBtn = document.createElement('button');
        editBtn.className = 'btn btn-icon btn-secondary';
        editBtn.style.padding = '4px 8px';
        editBtn.innerHTML = '<i class="fa-solid fa-pencil" style="font-size: 12px;"></i>';
        editBtn.onclick = () => openModal(task.id);

        const deleteBtn = document.createElement('button');
        deleteBtn.className = 'btn btn-icon btn-danger';
        deleteBtn.style.cssText = 'padding: 4px 8px; background-color: white; border: 1px solid #fee2e2;';
        deleteBtn.innerHTML = '<i class="fa-solid fa-trash" style="font-size: 12px;"></i>';
        deleteBtn.onclick = () => openDeleteModal(task.id);

        actions.appendChild(editBtn);
        actions.appendChild(deleteBtn);
        header.appendChild(badge);
        header.appendChild(actions);

        const title = document.createElement('h4');
        title.textContent = task.title; // Safe: textContent auto-escapes

        const desc = document.createElement('p');
        desc.className = 'mb-4';
        desc.style.cssText = 'font-size: 0.875rem; display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden; color: var(--text-secondary);';
        desc.textContent = task.description || ''; // Safe: textContent auto-escapes

        const meta = document.createElement('div');
        meta.className = 'd-flex align-center gap-2 mb-4';
        meta.style.cssText = 'font-size: 0.75rem; color: var(--text-muted);';
        meta.innerHTML = `<span><i class="fa-regular fa-calendar"></i> ${escapeHtml(dateDisplay)}</span>`;
        if (totalSubtasks > 0) {
            meta.innerHTML += `<span><i class="fa-solid fa-list-check"></i> ${completedSubtasks}/${totalSubtasks}</span>`;
        }

        const footer = document.createElement('div');
        footer.className = 'd-flex justify-between align-center';

        const statusBadge = document.createElement('div');
        statusBadge.className = `badge badge-${escapeHtml(task.status)}`;
        statusBadge.textContent = formatStatus(task.status);

        const statusBtn = document.createElement('button');
        statusBtn.className = 'btn btn-icon';
        const statusColor = task.status === 'completed' ? 'var(--success-color)' : task.status === 'inprogress' ? 'var(--primary-color)' : '#9CA3AF';
        statusBtn.style.cssText = `color: ${statusColor}; border: 1px solid currentColor;`;
        const statusIcon = task.status === 'completed' ? 'fa-check' : task.status === 'inprogress' ? 'fa-spinner' : 'fa-circle';
        statusBtn.innerHTML = `<i class="fa-solid ${statusIcon}"></i>`;
        statusBtn.title = 'Click to change status';
        statusBtn.onclick = () => cycleStatus(task.id);

        footer.appendChild(statusBadge);
        footer.appendChild(statusBtn);

        card.appendChild(header);
        card.appendChild(title);
        card.appendChild(desc);
        card.appendChild(meta);
        card.appendChild(footer);

        taskList.appendChild(card);
    });
}

function updateStats() {
    const total = appState.tasks.length;
    const pending = appState.tasks.filter(t => t.status !== 'completed').length;
    const completed = appState.tasks.filter(t => t.status === 'completed').length;
    const overdue = appState.tasks.filter(t => {
        const d = new Date(t.dueDate);
        d.setHours(23, 59, 59);
        return d < new Date() && t.status !== 'completed';
    }).length;

    document.getElementById('total-tasks').textContent = total;
    document.getElementById('pending-tasks').textContent = pending;
    document.getElementById('completed-tasks').textContent = completed;
    document.getElementById('overdue-tasks').textContent = overdue;
}

function openModal(taskId = null) {
    taskModal.classList.add('active');
    const modalTitle = taskModal.querySelector('.modal-header h3');
    const submitBtn = taskModal.querySelector('.modal-footer .btn-primary');

    const titleInput = document.getElementById('taskTitle');
    const descInput = document.getElementById('taskDescription');
    const dateInput = document.getElementById('taskDueDate');
    const endDateInput = document.getElementById('taskEndDate');
    const prioritySelect = document.getElementById('taskPriority');
    const statusSelect = document.getElementById('taskStatus');

    if (taskId) {
        appState.editingTaskId = taskId;
        const task = appState.tasks.find(t => t.id === taskId);
        if (task) {
            modalTitle.textContent = 'Edit Task';
            submitBtn.textContent = 'Update Task';

            titleInput.value = task.title || '';
            descInput.value = task.description || '';
            dateInput.value = task.dueDate || '';
            if (endDateInput) endDateInput.value = task.endDate || '';
            if (prioritySelect) prioritySelect.value = task.priority || 'low';
            if (statusSelect) statusSelect.value = task.status || 'todo';

            const container = document.getElementById('subtasks-container');
            container.innerHTML = '';
            if (task.subtasks) {
                task.subtasks.forEach(st => addSubtask(st.title, st.completed));
            }
        }
    } else {
        appState.editingTaskId = null;
        modalTitle.textContent = 'Add New Task';
        submitBtn.textContent = 'Save Task';
        taskForm.reset();
        document.getElementById('subtasks-container').innerHTML = '';
        dateInput.value = new Date().toISOString().split('T')[0];
        if (endDateInput) endDateInput.value = '';
        if (prioritySelect) prioritySelect.value = 'low';
        if (statusSelect) statusSelect.value = 'todo';
    }
}

function closeModal() {
    taskModal.classList.remove('active');
    appState.editingTaskId = null;
    taskForm.reset();
}

async function saveTask() {
    if (!currentUser) {
        alert("You must be logged in to save tasks.");
        return;
    }

    const titleInput = document.getElementById('taskTitle');
    const descInput = document.getElementById('taskDescription');
    const dateInput = document.getElementById('taskDueDate');
    const endDateInput = document.getElementById('taskEndDate');
    const prioritySelect = document.getElementById('taskPriority');
    const statusSelect = document.getElementById('taskStatus');

    if (!titleInput.value || !dateInput.value) {
        alert('Please fill in required fields');
        return;
    }

    const subtaskDivs = document.querySelectorAll('#subtasks-container > div');
    const subtasks = Array.from(subtaskDivs).map(div => ({
        title: div.querySelector('input[type="text"]').value,
        completed: div.querySelector('input[type="checkbox"]').checked
    })).filter(st => st.title.trim() !== '');

    const taskData = {
        title: titleInput.value,
        description: descInput.value || '',
        dueDate: dateInput.value,
        endDate: endDateInput ? endDateInput.value : '',
        priority: prioritySelect ? prioritySelect.value : 'low',
        status: statusSelect ? statusSelect.value : 'todo',
        category: 'Work',
        subtasks: subtasks
    };

    const btn = document.querySelector('.modal-footer .btn-primary');
    const originalText = btn.innerHTML;
    btn.innerHTML = '<i class="fa-solid fa-spinner fa-spin"></i> Saving...';
    btn.disabled = true;

    try {
        if (appState.editingTaskId) {
            await updateTask(currentUser.uid, appState.editingTaskId, taskData);
        } else {
            await createTask(currentUser.uid, taskData);
        }
        closeModal();
    } catch (error) {
        console.error("Error saving task:", error);
        alert("Failed to save task: " + error.message);
    } finally {
        btn.innerHTML = originalText;
        btn.disabled = false;
    }
}

function openDeleteModal(id) {
    pendingDeleteId = id;
    deleteModal.classList.add('active');
    const confirmBtn = document.getElementById('confirmDeleteBtn');
    if (confirmBtn) confirmBtn.onclick = confirmDelete;
}

function closeDeleteModal() {
    deleteModal.classList.remove('active');
    pendingDeleteId = null;
}

async function confirmDelete() {
    if (pendingDeleteId !== null && currentUser) {
        try {
            await deleteTask(currentUser.uid, pendingDeleteId);
        } catch (error) {
            console.error("Error deleting task:", error);
            alert("Failed to delete task.");
        }
    }
    closeDeleteModal();
}

async function cycleStatus(id) {
    const task = appState.tasks.find(t => t.id === id);
    if (task && currentUser) {
        const statusOrder = ['todo', 'inprogress', 'completed'];
        const nextIndex = (statusOrder.indexOf(task.status) + 1) % statusOrder.length;
        try {
            await updateTask(currentUser.uid, id, { status: statusOrder[nextIndex] });
        } catch (error) {
            console.error("Error updating status:", error);
        }
    }
}

function formatStatus(status) {
    if (status === 'inprogress') return 'In Progress';
    if (status === 'todo') return 'To Do';
    return status.charAt(0).toUpperCase() + status.slice(1);
}

function addSubtask(value = '', completed = false) {
    const container = document.getElementById('subtasks-container');
    const div = document.createElement('div');
    div.className = 'd-flex align-center gap-2 mt-2';

    const checkbox = document.createElement('input');
    checkbox.type = 'checkbox';
    checkbox.style.cssText = 'width: 16px; height: 16px;';
    checkbox.checked = completed;

    const input = document.createElement('input');
    input.type = 'text';
    input.className = 'form-control';
    input.placeholder = 'Sub-task title';
    input.style.flex = '1';
    input.value = value; // Safe: setting .value doesn't execute scripts

    const removeBtn = document.createElement('button');
    removeBtn.type = 'button';
    removeBtn.className = 'btn btn-icon';
    removeBtn.style.color = 'var(--danger-color)';
    removeBtn.innerHTML = '<i class="fa-solid fa-times"></i>';
    removeBtn.onclick = () => div.remove();

    div.appendChild(checkbox);
    div.appendChild(input);
    div.appendChild(removeBtn);
    container.appendChild(div);
}

function toggleProfileDropdown() {
    document.getElementById('profileDropdown').classList.toggle('active');
}
