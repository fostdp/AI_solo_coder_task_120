const express = require('express');
const cors = require('cors');
const bodyParser = require('body-parser');
const fs = require('fs');
const path = require('path');

const app = express();
const PORT = process.env.PORT || 3000;

app.use(cors());
app.use(bodyParser.json());
app.use(express.static(path.join(__dirname, 'public')));

const DATA_FILE = path.join(__dirname, 'scores.json');

function readScores() {
    try {
        if (fs.existsSync(DATA_FILE)) {
            const data = fs.readFileSync(DATA_FILE, 'utf8');
            return JSON.parse(data);
        }
    } catch (err) {
        console.error('Error reading scores:', err);
    }
    return [];
}

function writeScores(scores) {
    try {
        fs.writeFileSync(DATA_FILE, JSON.stringify(scores, null, 2), 'utf8');
    } catch (err) {
        console.error('Error writing scores:', err);
    }
}

app.post('/api/score', (req, res) => {
    try {
        const { name, time, steps, difficulty, levelHash } = req.body;
        
        if (!name || !time || !steps) {
            return res.status(400).json({ error: 'Name, time and steps are required' });
        }

        const scores = readScores();
        const newScore = {
            id: Date.now(),
            name: name.substring(0, 20),
            time: parseFloat(time),
            steps: parseInt(steps),
            difficulty: difficulty || 'normal',
            levelHash: levelHash || null,
            timestamp: new Date().toISOString()
        };

        scores.push(newScore);
        writeScores(scores);

        res.status(201).json(newScore);
    } catch (err) {
        console.error('Error saving score:', err);
        res.status(500).json({ error: 'Internal server error' });
    }
});

app.get('/api/leaderboard', (req, res) => {
    try {
        const scores = readScores();
        const difficulty = req.query.difficulty || 'normal';
        const limit = parseInt(req.query.limit) || 10;
        const levelHash = req.query.levelHash || null;

        let filteredScores = scores;
        
        if (difficulty === 'custom' && levelHash) {
            filteredScores = scores.filter(s => s.levelHash === levelHash);
        } else {
            filteredScores = scores.filter(s => s.difficulty === difficulty || !s.difficulty);
        }
        
        filteredScores.sort((a, b) => {
            if (a.time !== b.time) {
                return a.time - b.time;
            }
            return a.steps - b.steps;
        });

        const topScores = filteredScores.slice(0, limit);

        res.json(topScores);
    } catch (err) {
        console.error('Error getting leaderboard:', err);
        res.status(500).json({ error: 'Internal server error' });
    }
});

app.get('/api/health', (req, res) => {
    res.json({ status: 'ok', timestamp: new Date().toISOString() });
});

app.get('/', (req, res) => {
    res.sendFile(path.join(__dirname, 'public', 'index.html'));
});

app.listen(PORT, () => {
    console.log(`Server is running on http://localhost:${PORT}`);
    console.log(`API endpoints:`);
    console.log(`  POST /api/score - Submit a new score`);
    console.log(`  GET  /api/leaderboard - Get leaderboard`);
    console.log(`  GET  /api/health - Health check`);
});
