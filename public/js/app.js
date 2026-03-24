// API base URL
const API_URL = '/api';
let currentFilter = 'all';
let currentCategory = 'all';

// Initialize the app when DOM is loaded
document.addEventListener('DOMContentLoaded', () => {
    loadTasks();
    setupEventListeners();
});

// Setup event listeners
function setupEventListeners() {
    // Form submission
    document.getElementById('taskForm').addEventListener('submit', handleAddTask);

    // Edit form submission
    document.getElementById('editTaskForm').addEventListener('submit', handleEditTask);

    // Filter buttons
    document.querySelectorAll('.filter-btn').forEach(btn => {
        btn.addEventListener('click', (e) => {
            document.querySelectorAll('.filter-btn').forEach(b => b.classList.remove('active'));
            e.target.closest('.filter-btn').classList.add('active');
            currentFilter = e.target.closest('.filter-btn').getAttribute('data-filter');
            displayTasks();
        });
    });
}

// Load tasks from server
async function loadTasks() {
    try {
        const response = await fetch(`${API_URL}/tasks`);
        if (!response.ok) {
            throw new Error('Failed to load tasks');
        }
        const tasks = await response.json();
        window.allTasks = tasks;
        displayTasks();
    } catch (error) {
        console.error('Error loading tasks:', error);
        showAlert('Error loading tasks. Please check your database connection.', 'danger');
    }
}

// Display tasks with current filter
function displayTasks() {
    const container = document.getElementById('tasksContainer');
    const tasks = window.allTasks || [];

    // Filter tasks based on current filter
    let filteredTasks = tasks;
    if (currentFilter === 'pending') {
        filteredTasks = tasks.filter(task => task.completed === 0);
    } else if (currentFilter === 'completed') {
        filteredTasks = tasks.filter(task => task.completed === 1);
    }

    // Filter by category if selected
    if (currentCategory !== 'all') {
        filteredTasks = filteredTasks.filter(task => task.category === currentCategory);
    }

    if (filteredTasks.length === 0) {
        container.innerHTML = `
            <div class="empty-state">
                <i class="fas fa-inbox"></i>
                <p>${getEmptyMessage()}</p>
            </div>
        `;
        return;
    }

    // Sort tasks by due date
    filteredTasks.sort((a, b) => {
        if (a.due_date && b.due_date) {
            return new Date(a.due_date) - new Date(b.due_date);
        }
        return a.due_date ? -1 : 1;
    });

    container.innerHTML = filteredTasks.map(task => createTaskElement(task)).join('');

    // Add event listeners to all task checkboxes and action buttons
    document.querySelectorAll('.task-checkbox').forEach(checkbox => {
        checkbox.addEventListener('change', (e) => {
            const taskId = parseInt(e.target.getAttribute('data-task-id'));
            const isCompleted = e.target.checked;
            handleToggleComplete(taskId, isCompleted);
        });
    });

    document.querySelectorAll('.btn-delete').forEach(btn => {
        btn.addEventListener('click', (e) => {
            e.preventDefault();
            const taskId = parseInt(btn.getAttribute('data-task-id'));
            handleDeleteTask(taskId);
        });
    });

    document.querySelectorAll('.btn-edit').forEach(btn => {
        btn.addEventListener('click', (e) => {
            e.preventDefault();
            const taskId = parseInt(btn.getAttribute('data-task-id'));
            openEditModal(taskId);
        });
    });
}

// Get appropriate empty message
function getEmptyMessage() {
    if (currentFilter === 'pending') {
        return 'No pending tasks! Great job!';
    } else if (currentFilter === 'completed') {
        return 'No completed tasks yet.';
    } else if (currentCategory !== 'all') {
        return `No tasks in ${currentCategory} category.`;
    }
    return 'No tasks yet. Create one to get started!';
}

// Create task HTML element
function createTaskElement(task) {
    const taskDate = new Date(task.created_at).toLocaleDateString('en-US', {
        year: 'numeric',
        month: 'short',
        day: 'numeric'
    });

    const isOverdue = task.due_date && !task.completed && new Date(task.due_date) < new Date();
    const dueDate = task.due_date ? new Date(task.due_date).toLocaleDateString('en-US', {
        year: 'numeric',
        month: 'short',
        day: 'numeric'
    }) : null;

    const categoryColor = getCategoryColor(task.category);

    return `
        <div class="task-card ${task.completed ? 'completed' : ''} ${isOverdue ? 'overdue' : ''}">
            <div class="d-flex align-items-start gap-3">
                <input 
                    type="checkbox" 
                    class="task-checkbox" 
                    data-task-id="${task.id}"
                    ${task.completed ? 'checked' : ''}
                >
                <div class="flex-grow-1">
                    <div class="d-flex align-items-center gap-2 mb-2">
                        <div class="task-title">${escapeHtml(task.title)}</div>
                        <span class="badge" style="background-color: ${categoryColor};">
                            ${escapeHtml(task.category)}
                        </span>
                    </div>
                    ${task.description ? `<div class="task-description">${escapeHtml(task.description)}</div>` : ''}
                    <div class="task-meta">
                        <i class="fas fa-calendar"></i> Created: ${taskDate}
                        ${dueDate ? `<span class="ms-3" style="color: ${isOverdue ? '#ef4444' : '#64748b'};">
                            <i class="fas fa-clock"></i> Due: ${dueDate} ${isOverdue ? '<span class="text-danger">(Overdue)</span>' : ''}
                        </span>` : ''}
                    </div>
                    <div class="task-actions">
                        <button class="btn btn-sm btn-edit" data-task-id="${task.id}">
                            <i class="fas fa-edit"></i> Edit
                        </button>
                        <button class="btn btn-sm btn-delete" data-task-id="${task.id}">
                            <i class="fas fa-trash"></i> Delete
                        </button>
                    </div>
                </div>
            </div>
        </div>
    `;
}

// Get category color
function getCategoryColor(category) {
    const colors = {
        'Work': '#6366f1',
        'Personal': '#8b5cf6',
        'Shopping': '#10b981',
        'Health': '#ef4444',
        'Education': '#f59e0b',
        'Home': '#06b6d4',
        'General': '#64748b'
    };
    return colors[category] || '#64748b';
}

// Handle add task form submission
async function handleAddTask(e) {
    e.preventDefault();

    const title = document.getElementById('taskTitle').value.trim();
    const description = document.getElementById('taskDescription').value.trim();
    const due_date = document.getElementById('taskDueDate').value;
    const category = document.getElementById('taskCategory').value;

    // Client-side validation
    if (!title) {
        showAlert('Please enter a task title.', 'warning');
        return;
    }

    if (title.length > 255) {
        showAlert('Task title cannot exceed 255 characters.', 'warning');
        return;
    }

    try {
        const response = await fetch(`${API_URL}/tasks`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json'
            },
            body: JSON.stringify({
                title: title,
                description: description,
                due_date: due_date || null,
                category: category
            })
        });

        const data = await response.json();

        if (!response.ok) {
            showAlert(data.error || 'Failed to create task.', 'danger');
            return;
        }

        showAlert('Task created successfully!', 'success');
        document.getElementById('taskForm').reset();
        loadTasks();
    } catch (error) {
        console.error('Error creating task:', error);
        showAlert('Error creating task. Please try again.', 'danger');
    }
}

// Handle toggle complete
async function handleToggleComplete(taskId, isCompleted) {
    try {
        if (isCompleted) {
            // Check if the task is already complete
            const task = window.allTasks.find(t => t.id === taskId);
            if (task && task.completed === 1) {
                setTimeout(() => {
                    document.querySelector(`[data-task-id="${taskId}"]`).checked = true;
                }, 0);
                showAlert('This task is already marked as completed.', 'info');
                return;
            }
        }

        const response = await fetch(`${API_URL}/tasks/${taskId}`, {
            method: 'PUT',
            headers: {
                'Content-Type': 'application/json'
            },
            body: JSON.stringify({
                completed: isCompleted ? 1 : 0
            })
        });

        const data = await response.json();

        if (!response.ok) {
            showAlert(data.error || 'Failed to update task.', 'danger');
            loadTasks();
            return;
        }

        const message = isCompleted ? 'Task marked as completed!' : 'Task marked as pending!';
        showAlert(message, 'success');
        loadTasks();
    } catch (error) {
        console.error('Error updating task:', error);
        showAlert('Error updating task. Please try again.', 'danger');
        loadTasks();
    }
}

// Open edit modal
function openEditModal(taskId) {
    const task = window.allTasks.find(t => t.id === taskId);
    if (!task) {
        showAlert('Task not found.', 'danger');
        return;
    }

    document.getElementById('editTaskId').value = task.id;
    document.getElementById('editTaskTitle').value = task.title;
    document.getElementById('editTaskDescription').value = task.description;
    document.getElementById('editTaskDueDate').value = task.due_date || '';
    document.getElementById('editTaskCategory').value = task.category;

    const modal = new bootstrap.Modal(document.getElementById('editTaskModal'));
    modal.show();
}

// Handle edit task form submission
async function handleEditTask(e) {
    e.preventDefault();

    const taskId = parseInt(document.getElementById('editTaskId').value);
    const title = document.getElementById('editTaskTitle').value.trim();
    const description = document.getElementById('editTaskDescription').value.trim();
    const due_date = document.getElementById('editTaskDueDate').value;
    const category = document.getElementById('editTaskCategory').value;

    // Client-side validation
    if (!title) {
        showAlert('Please enter a task title.', 'warning');
        return;
    }

    if (title.length > 255) {
        showAlert('Task title cannot exceed 255 characters.', 'warning');
        return;
    }

    try {
        const response = await fetch(`${API_URL}/tasks/${taskId}`, {
            method: 'PUT',
            headers: {
                'Content-Type': 'application/json'
            },
            body: JSON.stringify({
                title: title,
                description: description,
                due_date: due_date || null,
                category: category
            })
        });

        const data = await response.json();

        if (!response.ok) {
            showAlert(data.error || 'Failed to update task.', 'danger');
            return;
        }

        showAlert('Task updated successfully!', 'success');
        const modal = bootstrap.Modal.getInstance(document.getElementById('editTaskModal'));
        modal.hide();
        loadTasks();
    } catch (error) {
        console.error('Error updating task:', error);
        showAlert('Error updating task. Please try again.', 'danger');
    }
}

// Handle delete task
function handleDeleteTask(taskId) {
    if (confirm('Are you sure you want to delete this task? This action cannot be undone.')) {
        deleteTask(taskId);
    }
}

async function deleteTask(taskId) {
    try {
        const response = await fetch(`${API_URL}/tasks/${taskId}`, {
            method: 'DELETE'
        });

        const data = await response.json();

        if (!response.ok) {
            showAlert(data.error || 'Failed to delete task.', 'danger');
            return;
        }

        showAlert('Task deleted successfully!', 'success');
        loadTasks();
    } catch (error) {
        console.error('Error deleting task:', error);
        showAlert('Error deleting task. Please try again.', 'danger');
    }
}

// Show alert message
function showAlert(message, type = 'info') {
    const alertContainer = document.querySelector('#alertContainer .col-md-8');
    const alertId = 'alert-' + Date.now();

    const alertHTML = `
        <div id="${alertId}" class="alert alert-${type} alert-dismissible fade show" role="alert">
            <span>${message}</span>
            <button type="button" class="btn-close" data-bs-dismiss="alert" aria-label="Close"></button>
        </div>
    `;

    alertContainer.insertAdjacentHTML('beforeend', alertHTML);

    // Auto dismiss after 5 seconds
    setTimeout(() => {
        const alertElement = document.getElementById(alertId);
        if (alertElement) {
            const alert = new bootstrap.Alert(alertElement);
            alert.close();
        }
    }, 5000);
}

// Escape HTML to prevent XSS
function escapeHtml(text) {
    const div = document.createElement('div');
    div.textContent = text;
    return div.innerHTML;
}
