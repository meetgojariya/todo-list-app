/**
 * Jest Setup File
 * Runs before all tests to configure the test environment
 */

// Set test environment timezone to UTC for consistent date testing
process.env.TZ = 'UTC';

// Suppress console.log during tests (comment out if you want to see logs)
// global.console = {
//     ...console,
//     log: jest.fn(),
//     debug: jest.fn(),
//     info: jest.fn(),
//     warn: jest.fn(),
// };

// Set a reasonable timeout for all tests
jest.setTimeout(10000);

// Add custom matchers if needed
expect.extend({
    toBeValidDate(received) {
        const pass = !isNaN(Date.parse(received));
        if (pass) {
            return {
                message: () => `expected ${received} not to be a valid date`,
                pass: true,
            };
        } else {
            return {
                message: () => `expected ${received} to be a valid date`,
                pass: false,
            };
        }
    },
    toBeValidCategory(received) {
        const validCategories = ['Work', 'Personal', 'Shopping', 'Health', 'Education', 'Home', 'General'];
        const pass = validCategories.includes(received);
        if (pass) {
            return {
                message: () => `expected ${received} not to be a valid category`,
                pass: true,
            };
        } else {
            return {
                message: () => `expected ${received} to be one of: ${validCategories.join(', ')}`,
                pass: false,
            };
        }
    },
});
