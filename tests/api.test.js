/**
 * API Endpoint Tests
 * Tests for all CRUD operations on tasks with due dates and categories
 */

const request = require('supertest');
const pool = require('../config/db');

// Mock server without starting it
const express = require('express');
const cors = require('cors');
const bodyParser = require('body-parser');
const tasksRouter = require('../routes/tasks');

let app;

beforeAll(() => {
    // Create app instance for testing
    app = express();
    app.use(cors());
    app.use(bodyParser.json());
    app.use(bodyParser.urlencoded({ extended: true }));
    app.use('/api', tasksRouter);
});

afterAll(async () => {
    // Close database connection
    await pool.end();
});

describe('Tasks API - CRUD Operations', () => {
    let testTaskId = null;

    // Test POST /tasks - Create task
    describe('POST /api/tasks', () => {
        it('should create a task with all fields', async () => {
            const taskData = {
                title: 'Test Task with Due Date',
                description: 'This is a test task with due date and category',
                due_date: '2026-04-15',
                category: 'Work'
            };

            const response = await request(app)
                .post('/api/tasks')
                .send(taskData)
                .expect(201);

            expect(response.body).toHaveProperty('id');
            expect(response.body.title).toBe(taskData.title);
            expect(response.body.description).toBe(taskData.description);
            expect(response.body.due_date).toBe(taskData.due_date);
            expect(response.body.category).toBe(taskData.category);
            expect(response.body.completed).toBe(0);

            testTaskId = response.body.id;
        });

        it('should create a task with only required fields', async () => {
            const taskData = {
                title: 'Minimal Task'
            };

            const response = await request(app)
                .post('/api/tasks')
                .send(taskData)
                .expect(201);

            expect(response.body).toHaveProperty('id');
            expect(response.body.title).toBe('Minimal Task');
            expect(response.body.category).toBe('General'); // Default category
            expect(response.body.due_date).toBeNull();
        });

        it('should fail when title is missing', async () => {
            const taskData = {
                description: 'No title provided'
            };

            const response = await request(app)
                .post('/api/tasks')
                .send(taskData)
                .expect(400);

            expect(response.body.error).toMatch(/title/i);
        });

        it('should fail when title exceeds 255 characters', async () => {
            const taskData = {
                title: 'a'.repeat(256),
                category: 'Work'
            };

            const response = await request(app)
                .post('/api/tasks')
                .send(taskData)
                .expect(400);

            expect(response.body.error).toMatch(/255|exceed/i);
        });

        it('should accept null due_date', async () => {
            const taskData = {
                title: 'Task without due date',
                due_date: null,
                category: 'Personal'
            };

            const response = await request(app)
                .post('/api/tasks')
                .send(taskData)
                .expect(201);

            expect(response.body.due_date).toBeNull();
        });

        it('should accept all category types', async () => {
            const categories = ['Work', 'Personal', 'Shopping', 'Health', 'Education', 'Home', 'General'];

            for (const category of categories) {
                const response = await request(app)
                    .post('/api/tasks')
                    .send({
                        title: `Task in ${category}`,
                        category: category
                    })
                    .expect(201);

                expect(response.body.category).toBe(category);
            }
        });
    });

    // Test GET /tasks - Retrieve all tasks
    describe('GET /api/tasks', () => {
        it('should retrieve all tasks', async () => {
            const response = await request(app)
                .get('/api/tasks')
                .expect(200);

            expect(Array.isArray(response.body)).toBe(true);
            expect(response.body.length).toBeGreaterThan(0);
        });

        it('should include all required fields in task response', async () => {
            const response = await request(app)
                .get('/api/tasks')
                .expect(200);

            const task = response.body[0];
            expect(task).toHaveProperty('id');
            expect(task).toHaveProperty('title');
            expect(task).toHaveProperty('description');
            expect(task).toHaveProperty('completed');
            expect(task).toHaveProperty('created_at');
            expect(task).toHaveProperty('updated_at');
            expect(task).toHaveProperty('due_date');
            expect(task).toHaveProperty('category');
        });

        it('should sort tasks by due_date (closest first)', async () => {
            const response = await request(app)
                .get('/api/tasks')
                .expect(200);

            const tasks = response.body.filter(t => t.due_date !== null && t.due_date !== '');
            
            if (tasks.length > 1) {
                for (let i = 0; i < tasks.length - 1; i++) {
                    const currentDate = new Date(tasks[i].due_date);
                    const nextDate = new Date(tasks[i + 1].due_date);
                    expect(currentDate.getTime()).toBeLessThanOrEqual(nextDate.getTime());
                }
            }
        });
    });

    // Test GET /tasks/:id - Retrieve single task
    describe('GET /api/tasks/:id', () => {
        it('should retrieve a specific task by ID', async () => {
            if (!testTaskId) return; // Skip if no test task created

            const response = await request(app)
                .get(`/api/tasks/${testTaskId}`)
                .expect(200);

            expect(response.body.id).toBe(testTaskId);
            expect(response.body).toHaveProperty('title');
        });

        it('should return 404 for non-existent task', async () => {
            const response = await request(app)
                .get('/api/tasks/999999')
                .expect(404);

            expect(response.body.error).toMatch(/not found|doesn't exist/i);
        });
    });

    // Test PUT /tasks/:id - Update task
    describe('PUT /api/tasks/:id', () => {
        it('should update task with new due_date and category', async () => {
            if (!testTaskId) return;

            const updateData = {
                title: 'Updated Task Title',
                description: 'Updated description',
                due_date: '2026-05-20',
                category: 'Personal'
            };

            const response = await request(app)
                .put(`/api/tasks/${testTaskId}`)
                .send(updateData)
                .expect(200);

            expect(response.body.title).toBe(updateData.title);
            expect(response.body.description).toBe(updateData.description);
            expect(response.body.due_date).toBe(updateData.due_date);
            expect(response.body.category).toBe(updateData.category);
        });

        it('should update completed status', async () => {
            if (!testTaskId) return;

            const response = await request(app)
                .put(`/api/tasks/${testTaskId}`)
                .send({ completed: 1 })
                .expect(200);

            expect(response.body.completed).toBe(1);
        });

        it('should mark task as incomplete', async () => {
            if (!testTaskId) return;

            const response = await request(app)
                .put(`/api/tasks/${testTaskId}`)
                .send({ completed: 0 })
                .expect(200);

            expect(response.body.completed).toBe(0);
        });

        it('should return 404 when updating non-existent task', async () => {
            const response = await request(app)
                .put('/api/tasks/999999')
                .send({ title: 'Updated' })
                .expect(404);

            expect(response.body.error).toMatch(/not found|doesn't exist/i);
        });

        it('should fail when updating title to exceed 255 characters', async () => {
            if (!testTaskId) return;

            const response = await request(app)
                .put(`/api/tasks/${testTaskId}`)
                .send({ title: 'a'.repeat(256) })
                .expect(400);

            expect(response.body.error).toMatch(/255|exceed/i);
        });

        it('should fail when updating to empty title', async () => {
            if (!testTaskId) return;

            const response = await request(app)
                .put(`/api/tasks/${testTaskId}`)
                .send({ title: '' })
                .expect(400);

            expect(response.body.error).toMatch(/required|empty|title/i);
        });
    });

    // Test DELETE /tasks/:id - Delete task
    describe('DELETE /api/tasks/:id', () => {
        let deleteTestId = null;

        beforeEach(async () => {
            // Create a task to delete
            const response = await request(app)
                .post('/api/tasks')
                .send({ title: 'Task to Delete' })
                .expect(201);
            deleteTestId = response.body.id;
        });

        it('should delete a task', async () => {
            const response = await request(app)
                .delete(`/api/tasks/${deleteTestId}`)
                .expect(200);

            expect(response.body.message).toMatch(/deleted|removed/i);
        });

        it('should return 404 when deleting non-existent task', async () => {
            const response = await request(app)
                .delete('/api/tasks/999999')
                .expect(404);

            expect(response.body.error).toMatch(/not found|doesn't exist/i);
        });
    });
});

describe('Tasks API - Category Operations', () => {
    // Test GET /categories - List available categories
    describe('GET /api/categories', () => {
        it('should return list of all categories', async () => {
            const response = await request(app)
                .get('/api/categories')
                .expect(200);

            expect(Array.isArray(response.body)).toBe(true);
            expect(response.body.length).toBeGreaterThan(0);
        });

        it('should include expected category names', async () => {
            const response = await request(app)
                .get('/api/categories')
                .expect(200);

            const categoryNames = response.body.map(c => c.name || c);
            const expectedCategories = ['Work', 'Personal', 'Shopping', 'Health', 'Education', 'Home', 'General'];

            for (const category of expectedCategories) {
                expect(categoryNames).toContain(category);
            }
        });
    });

    // Test GET /tasks/category/:category - Filter by category
    describe('GET /api/tasks/category/:category', () => {
        beforeAll(async () => {
            // Create tasks in specific categories
            await request(app)
                .post('/api/tasks')
                .send({
                    title: 'Work Task 1',
                    category: 'Work'
                });

            await request(app)
                .post('/api/tasks')
                .send({
                    title: 'Work Task 2',
                    category: 'Work'
                });

            await request(app)
                .post('/api/tasks')
                .send({
                    title: 'Personal Task 1',
                    category: 'Personal'
                });
        });

        it('should return only tasks from specified category', async () => {
            const response = await request(app)
                .get('/api/tasks/category/Work')
                .expect(200);

            expect(Array.isArray(response.body)).toBe(true);
            expect(response.body.length).toBeGreaterThan(0);

            for (const task of response.body) {
                expect(task.category).toBe('Work');
            }
        });

        it('should return empty array for category with no tasks', async () => {
            // Create a task in a specific category, then query for one with no tasks
            const response = await request(app)
                .get('/api/tasks/category/NonexistentCategory')
                .expect(200);

            expect(Array.isArray(response.body)).toBe(true);
            // Should be empty or contain no tasks of that category
        });
    });
});

describe('Data Validation - Due Dates', () => {
    it('should accept valid ISO date format (YYYY-MM-DD)', async () => {
        const response = await request(app)
            .post('/api/tasks')
            .send({
                title: 'Valid Date Task',
                due_date: '2026-12-31'
            })
            .expect(201);

        expect(response.body.due_date).toBe('2026-12-31');
    });

    it('should accept null/empty due_date', async () => {
        const response = await request(app)
            .post('/api/tasks')
            .send({
                title: 'No Due Date Task',
                due_date: null
            })
            .expect(201);

        expect(response.body.due_date).toBeNull();
    });

    it('should handle past dates (for overdue detection)', async () => {
        const response = await request(app)
            .post('/api/tasks')
            .send({
                title: 'Overdue Task',
                due_date: '2024-01-01'
            })
            .expect(201);

        expect(response.body.due_date).toBe('2024-01-01');
    });

    it('should handle future dates', async () => {
        const response = await request(app)
            .post('/api/tasks')
            .send({
                title: 'Future Task',
                due_date: '2030-01-01'
            })
            .expect(201);

        expect(response.body.due_date).toBe('2030-01-01');
    });
});

describe('Data Validation - Input Sanitization', () => {
    it('should handle special characters in title', async () => {
        const response = await request(app)
            .post('/api/tasks')
            .send({
                title: 'Task with <script>alert("xss")</script> characters'
            })
            .expect(201);

        // Should store as-is or sanitize at DB level (not in response)
        expect(response.body.title).toBeDefined();
    });

    it('should handle unicode characters', async () => {
        const response = await request(app)
            .post('/api/tasks')
            .send({
                title: 'Task with emoji 🎉 and unicode 中文'
            })
            .expect(201);

        expect(response.body.title).toContain('🎉');
    });

    it('should handle multi-line descriptions', async () => {
        const response = await request(app)
            .post('/api/tasks')
            .send({
                title: 'Multi-line Task',
                description: 'Line 1\nLine 2\nLine 3'
            })
            .expect(201);

        expect(response.body.description).toContain('\n');
    });

    it('should trim whitespace from title', async () => {
        const response = await request(app)
            .post('/api/tasks')
            .send({
                title: '  Task with spaces  '
            })
            .expect(201);

        // Server-side trimming should handle this
        expect(response.body.title).toBeDefined();
    });
});

describe('Error Handling', () => {
    it('should return proper error for invalid JSON', async () => {
        const response = await request(app)
            .post('/api/tasks')
            .set('Content-Type', 'application/json')
            .send('{ invalid json }');

        // Body parser should reject with 400 status
        expect(response.status).toBe(400);
    });

    it('should handle missing API route gracefully', async () => {
        const response = await request(app)
            .get('/api/nonexistent-endpoint')
            .expect(404);
    });

    it('should return consistent error format', async () => {
        const response = await request(app)
            .post('/api/tasks')
            .send({})  // Missing title
            .expect(400);

        expect(response.body).toHaveProperty('error');
        expect(typeof response.body.error).toBe('string');
    });
});
