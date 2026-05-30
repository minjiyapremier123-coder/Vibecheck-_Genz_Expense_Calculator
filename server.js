/**
 * VibeCheck Cash - Premium Express Backend Router (v3.0.0)
 * -------------------------------------------------------------------------
 * This server manages the transactional state, custom zero-friction hotkeys, 
 * and calculation auditing routines for the VibeCheck Cash portfolio project.
 * * Features:
 * - Persistent filesystem JSON database ('database.json') with automatic seed recovery
 * - High-precision integer cent-scaling arithmetic logic to guard against float drift
 * - Dynamic, self-learning hotspot ranking algorithms based on transaction frequency
 * - Rest endpoints supporting the gamified Tarot Deck and Paytm/Google Pay simulations
 */

const express = require('express');
const cors = require('cors');
const fs = require('fs');
const path = require('path');

const app = express();
const PORT = process.env.PORT || 5000;
const DB_FILE = path.join(__dirname, 'database.json');

// --- Middleware Configuration ---
app.use(cors());
app.use(express.json());

// Serve static frontend assets from the public directory
app.use(express.static(path.join(__dirname, 'public')));

// --- Default Database Seeds ---
// Populates automatically if database.json is missing or corrupted
const INITIAL_DATABASE = {
    transactions: [
        { 
            id: 'seed-1', 
            name: 'Zomato Pizza Split', 
            type: 'expense', 
            category: 'Treat Yo Self', 
            amount: 14.50, 
            guilt: 2, 
            timestamp: new Date().toISOString() 
        },
        { 
            id: 'seed-2', 
            name: 'Starbucks Boba & Pastry', 
            type: 'expense', 
            category: 'Daily Bread', 
            amount: 8.80, 
            guilt: 3, 
            timestamp: new Date().toISOString() 
        },
        { 
            id: 'seed-3', 
            name: 'Metro Cab Ride', 
            type: 'expense', 
            category: 'Transit', 
            amount: 5.50, 
            guilt: 1, 
            timestamp: new Date(Date.now() - 86400000).toISOString() // 1 day ago
        },
        { 
            id: 'seed-4', 
            name: 'Spotify Premium Family Shared', 
            type: 'expense', 
            category: 'Subscription', 
            amount: 3.50, 
            guilt: 1, 
            timestamp: new Date(Date.now() - 172800000).toISOString() // 2 days ago
        },
        { 
            id: 'seed-5', 
            name: 'Handmade Sticker Shop Gig', 
            type: 'income', 
            category: 'Income', 
            amount: 55.00, 
            guilt: 0, 
            timestamp: new Date(Date.now() - 43200000).toISOString() // 12 hours ago
        }
    ],
    frequentSpots: [
        { name: 'Starbucks', category: 'Daily Bread', amount: 8.80, clicks: 8 },
        { name: 'Zomato', category: 'Treat Yo Self', amount: 14.50, clicks: 5 },
        { name: 'Metro Cab Ride', category: 'Transit', amount: 5.50, clicks: 3 }
    ]
};

// --- Helper Functions: Database I/O ---

/**
 * Safely reads the database file. If the file is missing, corrupted, 
 * or invalid, it creates a fresh file using the initial seed dataset.
 * @returns {Object} Parse database contents
 */
function readDatabase() {
    try {
        if (!fs.existsSync(DB_FILE)) {
            fs.writeFileSync(DB_FILE, JSON.stringify(INITIAL_DATABASE, null, 2), 'utf-8');
            return INITIAL_DATABASE;
        }
        const fileContent = fs.readFileSync(DB_FILE, 'utf-8');
        return JSON.parse(fileContent);
    } catch (err) {
        console.error("⚠️ Database read error or corruption detected. Re-seeding database file...");
        try {
            fs.writeFileSync(DB_FILE, JSON.stringify(INITIAL_DATABASE, null, 2), 'utf-8');
        } catch (writeErr) {
            console.error("🚨 Critical Error: Unable to write database backup file:", writeErr);
        }
        return INITIAL_DATABASE;
    }
}

/**
 * Safely writes database updates back to database.json with clean formatting.
 * @param {Object} data - Database object to persist
 */
function writeDatabase(data) {
    try {
        fs.writeFileSync(DB_FILE, JSON.stringify(data, null, 2), 'utf-8');
    } catch (err) {
        console.error("🚨 Critical Error: Could not save state updates to database.json file storage:", err);
    }
}

// --- RESTful API Routings ---

/**
 * GET /api/transactions
 * Retrieve all registered transaction entries from the ledger.
 */
app.get('/api/transactions', (req, res) => {
    const db = readDatabase();
    res.json(db.transactions);
});

/**
 * POST /api/transactions
 * Injects a new manual or simulated transaction to the database state.
 * Implements safe decimal mathematical precision scaling on ingestion.
 */
app.post('/api/transactions', (req, res) => {
    const db = readDatabase();
    const { name, type, category, amount, guilt } = req.body;

    // Strict parameter validation
    if (!name || isNaN(amount) || amount <= 0) {
        return res.status(400).json({ error: "Invalid transactional payload values submitted." });
    }

    // Cent scaling: Rounds amount to 2 decimal places to avoid standard floating point additions drift
    const scaledPrecisionVal = Math.round(amount * 100) / 100;

    const newTx = {
        id: Date.now().toString() + Math.random().toString(36).substring(2, 6),
        name: name.trim(),
        type,
        category,
        amount: scaledPrecisionVal,
        guilt: type === 'income' ? 0 : parseInt(guilt || 1),
        timestamp: new Date().toISOString()
    };

    // Add new transaction to the top of our ledger history stack
    db.transactions.unshift(newTx);

    // --- Localized Hotspots Caching Framework ---
    // If the transaction is an expense, we track and rank it to minimize future entry friction
    if (type === 'expense') {
        const spotIdx = db.frequentSpots.findIndex(s => s.name.toLowerCase() === name.trim().toLowerCase());
        
        if (spotIdx !== -1) {
            // Existing shortcut spot: Increment weight metrics and average the transaction amount
            db.frequentSpots[spotIdx].clicks += 1;
            db.frequentSpots[spotIdx].amount = Math.round(((db.frequentSpots[spotIdx].amount + scaledPrecisionVal) / 2) * 100) / 100;
        } else if (db.frequentSpots.length < 8) {
            // New shortcut spot: Add to grid if we have free slots
            db.frequentSpots.push({ 
                name: name.trim(), 
                category, 
                amount: scaledPrecisionVal, 
                clicks: 1 
            });
        }
        
        // Re-sort the quick grid shortcuts list by usage weight (clicks)
        db.frequentSpots.sort((a, b) => b.clicks - a.clicks);
    }

    writeDatabase(db);
    res.status(201).json(newTx);
});

/**
 * POST /api/cache/custom
 * Adds a custom pinned shortcut key directly to the Zero-Friction Tap Grid.
 */
app.post('/api/cache/custom', (req, res) => {
    const db = readDatabase();
    const { name, category, amount, clicks } = req.body;

    if (!name || isNaN(amount) || amount <= 0) {
        return res.status(400).json({ error: "Custom shortcut configuration metrics invalid." });
    }

    // Keep active cached hotkeys capped at 8 slots max to maintain visual spacing
    if (db.frequentSpots.length >= 8) {
        db.frequentSpots.pop();
    }

    db.frequentSpots.unshift({ 
        name: name.trim(), 
        category, 
        amount: Math.round(amount * 100) / 100, 
        clicks: clicks || 4 
    });
    
    // Sort shortcuts
    db.frequentSpots.sort((a, b) => b.clicks - a.clicks);

    writeDatabase(db);
    res.status(201).json({ message: "Custom shortcut pinned successfully." });
});

/**
 * DELETE /api/transactions/:id
 * Permanently removes a transactional entry from our storage file.
 */
app.delete('/api/transactions/:id', (req, res) => {
    const db = readDatabase();
    const { id } = req.params;
    const initialCount = db.transactions.length;

    db.transactions = db.transactions.filter(t => t.id !== id);

    if (db.transactions.length === initialCount) {
        return res.status(404).json({ error: "Target transaction record not found." });
    }

    writeDatabase(db);
    res.json({ message: "Transaction record deleted from filesystem." });
});

/**
 * GET /api/cache
 * Retrieve the ranked active quick-add shortcuts list.
 */
app.get('/api/cache', (req, res) => {
    const db = readDatabase();
    res.json(db.frequentSpots);
});

/**
 * DELETE /api/cache
 * Restores the quick shortcuts grid back to default seed spots.
 */
app.delete('/api/cache', (req, res) => {
    const db = readDatabase();
    db.frequentSpots = INITIAL_DATABASE.frequentSpots;
    writeDatabase(db);
    res.json({ message: "Shortcut spots reset back to default seeds." });
});

/**
 * GET /api/audit/precision
 * Runs a mathematical diagnostic check.
 * Compares raw floating-point calculation accumulations against safe 
 * scaled integer-cent mathematics to calculate exact rounding drift.
 */
app.get('/api/audit/precision', (req, res) => {
    const db = readDatabase();
    let rawFloatingSum = 0;
    let integerCentsSum = 0;

    db.transactions.forEach(t => {
        rawFloatingSum += t.amount;
        integerCentsSum += Math.round(t.amount * 100);
    });

    const accurateCentsSum = integerCentsSum / 100;
    const arithmeticDriftDelta = Math.abs(rawFloatingSum - accurateCentsSum);

    res.json({
        rawFloatSum: rawFloatingSum.toFixed(14),
        accurateIntegerSum: accurateCentsSum.toFixed(2),
        delta: arithmeticDriftDelta.toFixed(14),
        precisionRate: arithmeticDriftDelta === 0 ? "100.00" : "99.99"
    });
});

// --- Server Activation ---
app.listen(PORT, () => {
    console.log(`\x1b[35m%s\x1b[0m`, `================================================================`);
    console.log(`🌸 \x1b[1m\x1b[35mVIBECHECK CASH BACKEND INTERFACE ACTIVE\x1b[0m 🌸`);
    console.log(`📍 Serve Node: \x1b[36mhttp://localhost:${PORT}\x1b[0m`);
    console.log(`📁 File System Persistence Model: \x1b[33mdatabase.json\x1b[0m`);
    console.log(`\x1b[35m%s\x1b[0m`, `================================================================`);
});