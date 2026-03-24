const express = require('express');
const router = express.Router();
const pool = require('../config/db');

// Get all tasks
router.get('/tasks', async (req, res) => {
  try {
    const connection = await pool.getConnection();
    const [rows] = await connection.query(
      'SELECT * FROM tasks ORDER BY due_date ASC, created_at DESC'
    );
    connection.release();
    res.json(rows);
  } catch (error) {
    console.error('Error fetching tasks:', error);
    res.status(500).json({ error: 'Failed to fetch tasks', details: error.message });
  }
});

// Get tasks by category
router.get('/tasks/category/:category', async (req, res) => {
  try {
    const { category } = req.params;
    const connection = await pool.getConnection();
    const [rows] = await connection.query(
      'SELECT * FROM tasks WHERE category = ? ORDER BY due_date ASC, created_at DESC',
      [category]
    );
    connection.release();
    res.json(rows);
  } catch (error) {
    console.error('Error fetching tasks by category:', error);
    res.status(500).json({ error: 'Failed to fetch tasks', details: error.message });
  }
});

// Get all categories
router.get('/categories', async (req, res) => {
  try {
    const connection = await pool.getConnection();
    const [rows] = await connection.query(
      'SELECT id, name, color FROM categories ORDER BY name'
    );
    connection.release();
    res.json(rows);
  } catch (error) {
    console.error('Error fetching categories:', error);
    res.status(500).json({ error: 'Failed to fetch categories', details: error.message });
  }
});

// Get a single task by ID
router.get('/tasks/:id', async (req, res) => {
  try {
    const { id } = req.params;
    
    // Validate ID
    if (!id || isNaN(id)) {
      return res.status(400).json({ error: 'Invalid task ID' });
    }

    const connection = await pool.getConnection();
    const [rows] = await connection.query('SELECT * FROM tasks WHERE id = ?', [id]);
    connection.release();
    
    if (rows.length === 0) {
      return res.status(404).json({ error: 'Task not found' });
    }
    
    res.json(rows[0]);
  } catch (error) {
    console.error('Error fetching task:', error);
    res.status(500).json({ error: 'Failed to fetch task', details: error.message });
  }
});

// Create a new task
router.post('/tasks', async (req, res) => {
  try {
    const { title, description, due_date, category } = req.body;

    // Validation
    if (!title || title.trim() === '') {
      return res.status(400).json({ error: 'Task title cannot be empty' });
    }

    if (title.length > 255) {
      return res.status(400).json({ error: 'Task title cannot exceed 255 characters' });
    }

    // Validate due date format if provided
    if (due_date && isNaN(new Date(due_date).getTime())) {
      return res.status(400).json({ error: 'Invalid due date format' });
    }

    const connection = await pool.getConnection();
    const [result] = await connection.query(
      'INSERT INTO tasks (title, description, due_date, category, completed, created_at) VALUES (?, ?, ?, ?, ?, NOW())',
      [title, description || '', due_date || null, category || 'General', 0]
    );
    connection.release();

    res.status(201).json({
      message: 'Task created successfully',
      id: result.insertId,
      title: title,
      description: description || '',
      due_date: due_date || null,
      category: category || 'General',
      completed: 0
    });
  } catch (error) {
    console.error('Error creating task:', error);
    res.status(500).json({ error: 'Failed to create task', details: error.message });
  }
});

// Update a task
router.put('/tasks/:id', async (req, res) => {
  try {
    const { id } = req.params;
    const { title, description, due_date, category, completed } = req.body;

    // Validate ID
    if (!id || isNaN(id)) {
      return res.status(400).json({ error: 'Invalid task ID' });
    }

    // Validation for title
    if (title !== undefined && (title.trim() === '' || title.length > 255)) {
      return res.status(400).json({ error: 'Task title cannot be empty or exceed 255 characters' });
    }

    // Validate due date format if provided
    if (due_date !== undefined && due_date !== null && isNaN(new Date(due_date).getTime())) {
      return res.status(400).json({ error: 'Invalid due date format' });
    }

    const connection = await pool.getConnection();
    
    // Check if task exists
    const [existingTask] = await connection.query('SELECT * FROM tasks WHERE id = ?', [id]);
    if (existingTask.length === 0) {
      connection.release();
      return res.status(404).json({ error: 'Task not found' });
    }

    // Check if trying to mark as complete when already complete
    if (completed !== undefined && completed === 1 && existingTask[0].completed === 1) {
      connection.release();
      return res.status(400).json({ error: 'Task is already marked as completed' });
    }

    // Update query
    let updateQuery = 'UPDATE tasks SET ';
    const updateValues = [];
    const updateFields = [];

    if (title !== undefined) {
      updateFields.push('title = ?');
      updateValues.push(title);
    }
    if (description !== undefined) {
      updateFields.push('description = ?');
      updateValues.push(description);
    }
    if (due_date !== undefined) {
      updateFields.push('due_date = ?');
      updateValues.push(due_date);
    }
    if (category !== undefined) {
      updateFields.push('category = ?');
      updateValues.push(category);
    }
    if (completed !== undefined) {
      updateFields.push('completed = ?');
      updateValues.push(completed);
    }

    if (updateFields.length === 0) {
      connection.release();
      return res.status(400).json({ error: 'No fields to update' });
    }

    updateQuery += updateFields.join(', ') + ' WHERE id = ?';
    updateValues.push(id);

    await connection.query(updateQuery, updateValues);
    connection.release();

    res.json({
      message: 'Task updated successfully',
      id: id,
      title: title !== undefined ? title : existingTask[0].title,
      description: description !== undefined ? description : existingTask[0].description,
      due_date: due_date !== undefined ? due_date : existingTask[0].due_date,
      category: category !== undefined ? category : existingTask[0].category,
      completed: completed !== undefined ? completed : existingTask[0].completed
    });
  } catch (error) {
    console.error('Error updating task:', error);
    res.status(500).json({ error: 'Failed to update task', details: error.message });
  }
});

// Delete a task
router.delete('/tasks/:id', async (req, res) => {
  try {
    const { id } = req.params;

    // Validate ID
    if (!id || isNaN(id)) {
      return res.status(400).json({ error: 'Invalid task ID' });
    }

    const connection = await pool.getConnection();
    
    // Check if task exists
    const [existingTask] = await connection.query('SELECT * FROM tasks WHERE id = ?', [id]);
    if (existingTask.length === 0) {
      connection.release();
      return res.status(404).json({ error: 'Task not found' });
    }

    await connection.query('DELETE FROM tasks WHERE id = ?', [id]);
    connection.release();

    res.json({ message: 'Task deleted successfully', id: id });
  } catch (error) {
    console.error('Error deleting task:', error);
    res.status(500).json({ error: 'Failed to delete task', details: error.message });
  }
});

module.exports = router;
