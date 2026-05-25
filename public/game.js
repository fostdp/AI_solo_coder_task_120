class MazeBallGame {
    constructor() {
        this.canvas = document.getElementById('game-canvas');
        this.ctx = this.canvas.getContext('2d');
        
        this.gameState = 'menu';
        this.difficulty = 'normal';
        this.trapMode = false;
        
        this.maze = null;
        this.mazeWidth = 10;
        this.mazeHeight = 10;
        this.cellSize = 30;
        this.wallThickness = 3;
        
        this.traps = [];
        this.trapPenalty = 5;
        
        this.ball = {
            x: 0,
            y: 0,
            vx: 0,
            vy: 0,
            radius: 10,
            maxSpeed: 5,
            acceleration: 0.3,
            friction: 0.98,
            bounceFactor: 0.5
        };
        
        this.startPos = { x: 1, y: 1 };
        this.endPos = { x: 8, y: 8 };
        
        this.tiltX = 0;
        this.tiltY = 0;
        this.keys = {};
        this.virtualInput = { x: 0, y: 0 };
        
        this.timer = 0;
        this.steps = 0;
        this.lastPosition = { x: 0, y: 0 };
        
        this.lastTime = 0;
        this.gameLoopId = null;
        
        this.API_BASE = '';
        
        this.editor = {
            canvas: null,
            ctx: null,
            width: 10,
            height: 10,
            cellSize: 40,
            currentTool: 'wall',
            maze: null,
            startPos: null,
            endPos: null,
            traps: [],
            isDrawing: false
        };
        
        this.customLevelData = null;
        this.currentLevelHash = null;
        
        this.init();
    }
    
    init() {
        this.setupCanvas();
        this.setupEventListeners();
        this.setupVirtualControls();
        this.setupUI();
    }
    
    setupCanvas() {
        this.resizeCanvas();
        window.addEventListener('resize', () => this.resizeCanvas());
    }
    
    resizeCanvas() {
        const container = document.querySelector('.canvas-container');
        if (!container) return;
        
        const maxWidth = Math.min(container.clientWidth - 20, 450);
        
        if (this.difficulty === 'easy') {
            this.mazeWidth = 5;
            this.mazeHeight = 5;
            this.cellSize = Math.floor(maxWidth / this.mazeWidth);
        } else if (this.difficulty === 'normal') {
            this.mazeWidth = 10;
            this.mazeHeight = 10;
            this.cellSize = Math.floor(maxWidth / this.mazeWidth);
        } else if (this.difficulty === 'hard') {
            this.mazeWidth = 15;
            this.mazeHeight = 15;
            this.cellSize = Math.floor(maxWidth / this.mazeWidth);
        }
        
        this.ball.radius = this.cellSize / 3;
        this.wallThickness = Math.max(2, Math.floor(this.cellSize / 10));
        
        this.canvas.width = this.mazeWidth * this.cellSize;
        this.canvas.height = this.mazeHeight * this.cellSize;
    }
    
    setupEventListeners() {
        window.addEventListener('keydown', (e) => {
            this.keys[e.key] = true;
            if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', ' '].includes(e.key)) {
                e.preventDefault();
            }
        });
        
        window.addEventListener('keyup', (e) => {
            this.keys[e.key] = false;
        });
        
        if ('DeviceOrientationEvent' in window) {
            if (typeof DeviceOrientationEvent.requestPermission === 'function') {
                document.addEventListener('click', () => {
                    DeviceOrientationEvent.requestPermission()
                        .then(response => {
                            if (response === 'granted') {
                                window.addEventListener('deviceorientation', (e) => {
                                    this.handleDeviceOrientation(e);
                                });
                            }
                        })
                        .catch(console.error);
                }, { once: true });
            } else {
                window.addEventListener('deviceorientation', (e) => {
                    this.handleDeviceOrientation(e);
                });
            }
        }
    }
    
    setupVirtualControls() {
        const dpadBtns = document.querySelectorAll('.dpad-btn');
        
        const handleStart = (e) => {
            e.preventDefault();
            const btn = e.currentTarget;
            const dir = btn.dataset.dir;
            this.setVirtualInput(dir, true);
            btn.classList.add('active');
        };
        
        const handleEnd = (e) => {
            e.preventDefault();
            const btn = e.currentTarget;
            const dir = btn.dataset.dir;
            this.setVirtualInput(dir, false);
            btn.classList.remove('active');
        };
        
        dpadBtns.forEach(btn => {
            btn.addEventListener('mousedown', handleStart);
            btn.addEventListener('mouseup', handleEnd);
            btn.addEventListener('mouseleave', handleEnd);
            btn.addEventListener('touchstart', handleStart, { passive: false });
            btn.addEventListener('touchend', handleEnd, { passive: false });
            btn.addEventListener('touchcancel', handleEnd, { passive: false });
        });
    }
    
    setVirtualInput(dir, isPressed) {
        switch(dir) {
            case 'up':
                this.virtualInput.y = isPressed ? -1 : 0;
                break;
            case 'down':
                this.virtualInput.y = isPressed ? 1 : 0;
                break;
            case 'left':
                this.virtualInput.x = isPressed ? -1 : 0;
                break;
            case 'right':
                this.virtualInput.x = isPressed ? 1 : 0;
                break;
        }
    }
    
    handleDeviceOrientation(e) {
        if (this.gameState !== 'playing') return;
        
        const beta = e.beta || 0;
        const gamma = e.gamma || 0;
        
        this.tiltY = Math.max(-1, Math.min(1, beta / 45));
        this.tiltX = Math.max(-1, Math.min(1, gamma / 45));
    }
    
    setupUI() {
        document.getElementById('start-btn').addEventListener('click', () => {
            this.difficulty = document.getElementById('difficulty').value;
            this.trapMode = document.getElementById('trap-mode').checked;
            this.customLevelData = null;
            this.currentLevelHash = null;
            this.startGame();
        });
        
        document.getElementById('leaderboard-btn').addEventListener('click', () => {
            this.showLeaderboard();
        });
        
        document.getElementById('pause-btn').addEventListener('click', () => {
            this.pauseGame();
        });
        
        document.getElementById('resume-btn').addEventListener('click', () => {
            this.resumeGame();
        });
        
        document.getElementById('restart-btn').addEventListener('click', () => {
            this.hideScreen('pause-screen');
            this.startGame();
        });
        
        document.getElementById('quit-btn').addEventListener('click', () => {
            this.hideScreen('pause-screen');
            this.goToMenu();
        });
        
        document.getElementById('trap-ok-btn').addEventListener('click', () => {
            this.hideScreen('trap-screen');
            this.ball.x = (this.startPos.x + 0.5) * this.cellSize;
            this.ball.y = (this.startPos.y + 0.5) * this.cellSize;
            this.ball.vx = 0;
            this.ball.vy = 0;
            this.gameState = 'playing';
            this.lastTime = performance.now();
            this.gameLoop();
        });
        
        document.getElementById('save-score-btn').addEventListener('click', () => {
            this.saveScore();
        });
        
        document.getElementById('play-again-btn').addEventListener('click', () => {
            this.hideScreen('victory-screen');
            this.startGame();
        });
        
        document.getElementById('victory-menu-btn').addEventListener('click', () => {
            this.hideScreen('victory-screen');
            this.goToMenu();
        });
        
        document.getElementById('back-to-menu-btn').addEventListener('click', () => {
            this.goToMenu();
        });
        
        document.getElementById('leaderboard-difficulty').addEventListener('change', (e) => {
            const customSelector = document.getElementById('custom-level-selector');
            if (e.target.value === 'custom') {
                customSelector.style.display = 'block';
            } else {
                customSelector.style.display = 'none';
                this.loadLeaderboard();
            }
        });
        
        document.getElementById('load-custom-leaderboard-btn').addEventListener('click', () => {
            const hash = document.getElementById('custom-level-hash').value.trim();
            if (hash) {
                this.currentLevelHash = hash;
                this.loadLeaderboard();
            }
        });
        
        document.getElementById('player-name').addEventListener('keypress', (e) => {
            if (e.key === 'Enter') {
                this.saveScore();
            }
        });
        
        document.getElementById('editor-btn').addEventListener('click', () => {
            this.showEditor();
        });
        
        document.getElementById('editor-menu-btn').addEventListener('click', () => {
            this.goToMenu();
        });
        
        document.getElementById('challenge-btn').addEventListener('click', () => {
            this.showChallengeScreen();
        });
        
        document.getElementById('challenge-menu-btn').addEventListener('click', () => {
            this.goToMenu();
        });
        
        document.getElementById('start-challenge-btn').addEventListener('click', () => {
            this.startChallenge();
        });
        
        document.getElementById('apply-size-btn').addEventListener('click', () => {
            this.resizeEditor();
        });
        
        document.getElementById('clear-level-btn').addEventListener('click', () => {
            this.clearEditor();
        });
        
        document.getElementById('test-level-btn').addEventListener('click', () => {
            this.testCustomLevel();
        });
        
        document.getElementById('generate-share-code-btn').addEventListener('click', () => {
            this.generateShareCode();
        });
        
        document.getElementById('copy-share-code-btn').addEventListener('click', () => {
            this.copyShareCode();
        });
        
        document.getElementById('close-share-modal-btn').addEventListener('click', () => {
            this.hideScreen('share-code-modal');
        });
        
        document.querySelectorAll('.tool-btn').forEach(btn => {
            btn.addEventListener('click', (e) => {
                document.querySelectorAll('.tool-btn').forEach(b => b.classList.remove('active'));
                e.target.classList.add('active');
                this.editor.currentTool = e.target.dataset.tool;
            });
        });
    }
    
    generateMaze() {
        let maze;
        let attempts = 0;
        const maxAttempts = 100;
        
        do {
            maze = this.generateMazeDFS();
            attempts++;
        } while (!this.hasPath(maze, this.startPos, this.endPos) && attempts < maxAttempts);
        
        if (attempts >= maxAttempts) {
            console.warn('Could not generate a valid maze after max attempts');
        }
        
        return maze;
    }
    
    generateMazeDFS() {
        const maze = [];
        const stack = [];
        
        for (let y = 0; y < this.mazeHeight; y++) {
            maze[y] = [];
            for (let x = 0; x < this.mazeWidth; x++) {
                maze[y][x] = {
                    x, y,
                    visited: false,
                    walls: {
                        top: true,
                        right: true,
                        bottom: true,
                        left: true
                    }
                };
            }
        }
        
        const startCell = maze[this.startPos.y][this.startPos.x];
        startCell.visited = true;
        stack.push(startCell);
        
        while (stack.length > 0) {
            const current = stack[stack.length - 1];
            const neighbors = this.getUnvisitedNeighbors(maze, current);
            
            if (neighbors.length > 0) {
                const next = neighbors[Math.floor(Math.random() * neighbors.length)];
                this.removeWalls(current, next);
                next.visited = true;
                stack.push(next);
            } else {
                stack.pop();
            }
        }
        
        return maze;
    }
    
    hasPath(maze, start, end) {
        const visited = new Set();
        const queue = [start];
        
        while (queue.length > 0) {
            const current = queue.shift();
            const key = `${current.x},${current.y}`;
            
            if (visited.has(key)) continue;
            visited.add(key);
            
            if (current.x === end.x && current.y === end.y) {
                return true;
            }
            
            const cell = maze[current.y][current.x];
            
            if (!cell.walls.top && current.y > 0) {
                queue.push({ x: current.x, y: current.y - 1 });
            }
            if (!cell.walls.right && current.x < this.mazeWidth - 1) {
                queue.push({ x: current.x + 1, y: current.y });
            }
            if (!cell.walls.bottom && current.y < this.mazeHeight - 1) {
                queue.push({ x: current.x, y: current.y + 1 });
            }
            if (!cell.walls.left && current.x > 0) {
                queue.push({ x: current.x - 1, y: current.y });
            }
        }
        
        return false;
    }
    
    getUnvisitedNeighbors(maze, cell) {
        const neighbors = [];
        const { x, y } = cell;
        
        if (y > 0 && !maze[y - 1][x].visited) {
            neighbors.push(maze[y - 1][x]);
        }
        if (x < this.mazeWidth - 1 && !maze[y][x + 1].visited) {
            neighbors.push(maze[y][x + 1]);
        }
        if (y < this.mazeHeight - 1 && !maze[y + 1][x].visited) {
            neighbors.push(maze[y + 1][x]);
        }
        if (x > 0 && !maze[y][x - 1].visited) {
            neighbors.push(maze[y][x - 1]);
        }
        
        return neighbors;
    }
    
    removeWalls(current, next) {
        const dx = next.x - current.x;
        const dy = next.y - current.y;
        
        if (dx === 1) {
            current.walls.right = false;
            next.walls.left = false;
        } else if (dx === -1) {
            current.walls.left = false;
            next.walls.right = false;
        } else if (dy === 1) {
            current.walls.bottom = false;
            next.walls.top = false;
        } else if (dy === -1) {
            current.walls.top = false;
            next.walls.bottom = false;
        }
    }
    
    generateTraps() {
        this.traps = [];
        
        if (!this.trapMode) return;
        
        const numTraps = Math.min(
            Math.floor(this.mazeWidth * this.mazeHeight * 0.1),
            10
        );
        
        const availablePositions = [];
        
        for (let y = 0; y < this.mazeHeight; y++) {
            for (let x = 0; x < this.mazeWidth; x++) {
                if (x === this.startPos.x && y === this.startPos.y) continue;
                if (x === this.endPos.x && y === this.endPos.y) continue;
                availablePositions.push({ x, y });
            }
        }
        
        for (let i = 0; i < numTraps && availablePositions.length > 0; i++) {
            const index = Math.floor(Math.random() * availablePositions.length);
            this.traps.push(availablePositions.splice(index, 1)[0]);
        }
    }
    
    startGame() {
        if (this.customLevelData) {
            this.startCustomGame();
            return;
        }
        
        this.resizeCanvas();
        
        if (this.difficulty === 'easy') {
            this.startPos = { x: 0, y: 0 };
            this.endPos = { x: 4, y: 4 };
        } else if (this.difficulty === 'normal') {
            this.startPos = { x: 0, y: 0 };
            this.endPos = { x: 9, y: 9 };
        } else if (this.difficulty === 'hard') {
            this.startPos = { x: 0, y: 0 };
            this.endPos = { x: 14, y: 14 };
        }
        
        this.maze = this.generateMaze();
        this.generateTraps();
        
        this.ball.x = (this.startPos.x + 0.5) * this.cellSize;
        this.ball.y = (this.startPos.y + 0.5) * this.cellSize;
        this.ball.vx = 0;
        this.ball.vy = 0;
        
        this.lastPosition = { x: this.ball.x, y: this.ball.y };
        
        this.timer = 0;
        this.steps = 0;
        
        this.tiltX = 0;
        this.tiltY = 0;
        this.virtualInput = { x: 0, y: 0 };
        
        document.getElementById('timer').textContent = '00:00.0';
        document.getElementById('steps').textContent = '0';
        
        document.getElementById('save-message').style.display = 'none';
        document.getElementById('player-name').value = '';
        document.getElementById('save-score-btn').disabled = false;
        document.getElementById('player-name').disabled = false;
        
        this.showScreen('game-screen');
        this.gameState = 'playing';
        this.lastTime = performance.now();
        this.gameLoop();
    }
    
    startCustomGame() {
        const data = this.customLevelData;
        
        this.mazeWidth = data.width;
        this.mazeHeight = data.height;
        this.maze = data.maze;
        this.startPos = data.startPos;
        this.endPos = data.endPos;
        this.traps = data.traps || [];
        this.trapMode = this.traps.length > 0;
        
        const container = document.querySelector('.canvas-container');
        const maxWidth = Math.min(container.clientWidth - 20, 450);
        this.cellSize = Math.floor(maxWidth / this.mazeWidth);
        this.ball.radius = this.cellSize / 3;
        this.wallThickness = Math.max(2, Math.floor(this.cellSize / 10));
        
        this.canvas.width = this.mazeWidth * this.cellSize;
        this.canvas.height = this.mazeHeight * this.cellSize;
        
        this.ball.x = (this.startPos.x + 0.5) * this.cellSize;
        this.ball.y = (this.startPos.y + 0.5) * this.cellSize;
        this.ball.vx = 0;
        this.ball.vy = 0;
        
        this.lastPosition = { x: this.ball.x, y: this.ball.y };
        this.timer = 0;
        this.steps = 0;
        
        this.tiltX = 0;
        this.tiltY = 0;
        this.virtualInput = { x: 0, y: 0 };
        
        document.getElementById('timer').textContent = '00:00.0';
        document.getElementById('steps').textContent = '0';
        
        document.getElementById('save-message').style.display = 'none';
        document.getElementById('player-name').value = '';
        document.getElementById('save-score-btn').disabled = false;
        document.getElementById('player-name').disabled = false;
        
        this.showScreen('game-screen');
        this.gameState = 'playing';
        this.lastTime = performance.now();
        this.gameLoop();
    }
    
    gameLoop(currentTime = performance.now()) {
        if (this.gameState !== 'playing') return;
        
        const deltaTime = (currentTime - this.lastTime) / 1000;
        this.lastTime = currentTime;
        
        this.update(deltaTime);
        this.render();
        
        this.gameLoopId = requestAnimationFrame((t) => this.gameLoop(t));
    }
    
    update(deltaTime) {
        this.timer += deltaTime;
        this.updateTimerDisplay();
        this.handleInput(deltaTime);
        this.ball.vx *= this.ball.friction;
        this.ball.vy *= this.ball.friction;
        
        const speed = Math.sqrt(this.ball.vx * this.ball.vx + this.ball.vy * this.ball.vy);
        if (speed > this.ball.maxSpeed) {
            this.ball.vx = (this.ball.vx / speed) * this.ball.maxSpeed;
            this.ball.vy = (this.ball.vy / speed) * this.ball.maxSpeed;
        }
        
        this.moveBallWithCollisionSubstep(deltaTime);
        this.checkTrapCollision();
        this.checkSteps();
        this.checkWinCondition();
    }
    
    handleInput(deltaTime) {
        let inputX = 0;
        let inputY = 0;
        
        if (this.keys['ArrowLeft'] || this.keys['a'] || this.keys['A']) {
            inputX -= 1;
        }
        if (this.keys['ArrowRight'] || this.keys['d'] || this.keys['D']) {
            inputX += 1;
        }
        if (this.keys['ArrowUp'] || this.keys['w'] || this.keys['W']) {
            inputY -= 1;
        }
        if (this.keys['ArrowDown'] || this.keys['s'] || this.keys['S']) {
            inputY += 1;
        }
        
        if (this.virtualInput.x !== 0) {
            inputX = this.virtualInput.x;
        }
        if (this.virtualInput.y !== 0) {
            inputY = this.virtualInput.y;
        }
        
        if (Math.abs(this.tiltX) > 0.05) {
            inputX = this.tiltX;
        }
        if (Math.abs(this.tiltY) > 0.05) {
            inputY = this.tiltY;
        }
        
        this.ball.vx += inputX * this.ball.acceleration;
        this.ball.vy += inputY * this.ball.acceleration;
    }
    
    moveBallWithCollisionSubstep(deltaTime) {
        const speed = Math.sqrt(this.ball.vx * this.ball.vx + this.ball.vy * this.ball.vy);
        
        if (speed < 0.001) {
            return;
        }
        
        const minStep = Math.min(this.ball.radius * 0.5, this.wallThickness * 0.5);
        const totalDistance = speed;
        const numSteps = Math.max(1, Math.ceil(totalDistance / minStep));
        
        const stepVx = this.ball.vx / numSteps;
        const stepVy = this.ball.vy / numSteps;
        
        for (let i = 0; i < numSteps; i++) {
            const oldX = this.ball.x;
            const oldY = this.ball.y;
            
            this.ball.x += stepVx;
            this.ball.y += stepVy;
            
            const collision = this.checkCollisionAtPosition(this.ball.x, this.ball.y);
            
            if (collision.collided) {
                this.ball.x = oldX;
                this.ball.y = oldY;
                
                if (collision.horizontal) {
                    this.ball.vx = -this.ball.vx * this.ball.bounceFactor;
                }
                if (collision.vertical) {
                    this.ball.vy = -this.ball.vy * this.ball.bounceFactor;
                }
                
                const remainingSteps = numSteps - i - 1;
                if (remainingSteps > 0) {
                    const newStepVx = this.ball.vx / numSteps;
                    const newStepVy = this.ball.vy / numSteps;
                    
                    for (let j = 0; j < remainingSteps; j++) {
                        this.ball.x += newStepVx;
                        this.ball.y += newStepVy;
                        
                        const secondCollision = this.checkCollisionAtPosition(this.ball.x, this.ball.y);
                        if (secondCollision.collided) {
                            this.ball.x -= newStepVx;
                            this.ball.y -= newStepVy;
                            if (secondCollision.horizontal) {
                                this.ball.vx = 0;
                            }
                            if (secondCollision.vertical) {
                                this.ball.vy = 0;
                            }
                            break;
                        }
                    }
                }
                break;
            }
        }
        
        this.ball.x = Math.max(this.ball.radius, Math.min(this.canvas.width - this.ball.radius, this.ball.x));
        this.ball.y = Math.max(this.ball.radius, Math.min(this.canvas.height - this.ball.radius, this.ball.y));
    }
    
    checkCollisionAtPosition(x, y) {
        const result = {
            collided: false,
            horizontal: false,
            vertical: false
        };
        
        const leftEdge = x - this.ball.radius;
        const rightEdge = x + this.ball.radius;
        const topEdge = y - this.ball.radius;
        const bottomEdge = y + this.ball.radius;
        
        const centerCellX = Math.floor(x / this.cellSize);
        const centerCellY = Math.floor(y / this.cellSize);
        
        const checkCells = [];
        for (let dy = -1; dy <= 1; dy++) {
            for (let dx = -1; dx <= 1; dx++) {
                const cx = centerCellX + dx;
                const cy = centerCellY + dy;
                if (cx >= 0 && cx < this.mazeWidth && cy >= 0 && cy < this.mazeHeight) {
                    checkCells.push({ x: cx, y: cy });
                }
            }
        }
        
        for (const cellPos of checkCells) {
            const cell = this.maze[cellPos.y][cellPos.x];
            const cellLeft = cellPos.x * this.cellSize;
            const cellTop = cellPos.y * this.cellSize;
            const cellRight = cellLeft + this.cellSize;
            const cellBottom = cellTop + this.cellSize;
            
            if (cell.walls.left) {
                const wallX = cellLeft + this.wallThickness;
                if (rightEdge > cellLeft && leftEdge < wallX) {
                    if (bottomEdge > cellTop && topEdge < cellBottom) {
                        result.collided = true;
                        result.horizontal = true;
                    }
                }
            }
            
            if (cell.walls.right) {
                const wallX = cellRight - this.wallThickness;
                if (leftEdge < cellRight && rightEdge > wallX) {
                    if (bottomEdge > cellTop && topEdge < cellBottom) {
                        result.collided = true;
                        result.horizontal = true;
                    }
                }
            }
            
            if (cell.walls.top) {
                const wallY = cellTop + this.wallThickness;
                if (bottomEdge > cellTop && topEdge < wallY) {
                    if (rightEdge > cellLeft && leftEdge < cellRight) {
                        result.collided = true;
                        result.vertical = true;
                    }
                }
            }
            
            if (cell.walls.bottom) {
                const wallY = cellBottom - this.wallThickness;
                if (topEdge < cellBottom && bottomEdge > wallY) {
                    if (rightEdge > cellLeft && leftEdge < cellRight) {
                        result.collided = true;
                        result.vertical = true;
                    }
                }
            }
        }
        
        return result;
    }
    
    checkTrapCollision() {
        const ballCellX = Math.floor(this.ball.x / this.cellSize);
        const ballCellY = Math.floor(this.ball.y / this.cellSize);
        
        const ballCenterX = (ballCellX + 0.5) * this.cellSize;
        const ballCenterY = (ballCellY + 0.5) * this.cellSize;
        
        const dx = this.ball.x - ballCenterX;
        const dy = this.ball.y - ballCenterY;
        const distance = Math.sqrt(dx * dx + dy * dy);
        
        if (distance < this.cellSize * 0.25) {
            for (const trap of this.traps) {
                if (trap.x === ballCellX && trap.y === ballCellY) {
                    this.onTrapHit();
                    break;
                }
            }
        }
    }
    
    onTrapHit() {
        this.gameState = 'trap';
        cancelAnimationFrame(this.gameLoopId);
        
        this.timer += this.trapPenalty;
        
        document.querySelector('.trap-penalty').textContent = `扣除${this.trapPenalty}秒时间`;
        this.showScreen('trap-screen');
    }
    
    checkSteps() {
        const dx = this.ball.x - this.lastPosition.x;
        const dy = this.ball.y - this.lastPosition.y;
        const distance = Math.sqrt(dx * dx + dy * dy);
        
        if (distance > this.cellSize * 0.3) {
            this.steps++;
            this.lastPosition = { x: this.ball.x, y: this.ball.y };
            document.getElementById('steps').textContent = this.steps;
        }
    }
    
    checkWinCondition() {
        const endCellX = (this.endPos.x + 0.5) * this.cellSize;
        const endCellY = (this.endPos.y + 0.5) * this.cellSize;
        
        const dx = this.ball.x - endCellX;
        const dy = this.ball.y - endCellY;
        const distance = Math.sqrt(dx * dx + dy * dy);
        
        if (distance < this.cellSize * 0.4) {
            this.winGame();
        }
    }
    
    winGame() {
        this.gameState = 'victory';
        cancelAnimationFrame(this.gameLoopId);
        
        document.getElementById('final-time').textContent = this.formatTime(this.timer);
        document.getElementById('final-steps').textContent = this.steps;
        
        this.showScreen('victory-screen');
    }
    
    updateTimerDisplay() {
        document.getElementById('timer').textContent = this.formatTime(this.timer);
    }
    
    formatTime(seconds) {
        const mins = Math.floor(seconds / 60);
        const secs = (seconds % 60).toFixed(1);
        return `${mins.toString().padStart(2, '0')}:${secs.padStart(4, '0')}`;
    }
    
    render() {
        this.ctx.fillStyle = '#f5f5f5';
        this.ctx.fillRect(0, 0, this.canvas.width, this.canvas.height);
        
        this.drawTraps();
        this.drawMaze();
        this.drawStartEnd();
        this.drawBall();
    }
    
    drawMaze() {
        this.ctx.strokeStyle = '#333';
        this.ctx.lineWidth = this.wallThickness;
        this.ctx.lineCap = 'round';
        
        for (let y = 0; y < this.mazeHeight; y++) {
            for (let x = 0; x < this.mazeWidth; x++) {
                const cell = this.maze[y][x];
                const left = x * this.cellSize;
                const top = y * this.cellSize;
                const right = left + this.cellSize;
                const bottom = top + this.cellSize;
                
                this.ctx.beginPath();
                
                if (cell.walls.top) {
                    this.ctx.moveTo(left, top);
                    this.ctx.lineTo(right, top);
                }
                if (cell.walls.right) {
                    this.ctx.moveTo(right, top);
                    this.ctx.lineTo(right, bottom);
                }
                if (cell.walls.bottom) {
                    this.ctx.moveTo(left, bottom);
                    this.ctx.lineTo(right, bottom);
                }
                if (cell.walls.left) {
                    this.ctx.moveTo(left, top);
                    this.ctx.lineTo(left, bottom);
                }
                
                this.ctx.stroke();
            }
        }
    }
    
    drawTraps() {
        this.ctx.fillStyle = 'rgba(231, 76, 60, 0.4)';
        
        for (const trap of this.traps) {
            const trapX = (trap.x + 0.5) * this.cellSize;
            const trapY = (trap.y + 0.5) * this.cellSize;
            const trapRadius = this.cellSize * 0.35;
            
            this.ctx.beginPath();
            this.ctx.arc(trapX, trapY, trapRadius, 0, Math.PI * 2);
            this.ctx.fill();
            
            this.ctx.fillStyle = '#e74c3c';
            this.ctx.font = `bold ${this.cellSize * 0.4}px Arial`;
            this.ctx.textAlign = 'center';
            this.ctx.textBaseline = 'middle';
            this.ctx.fillText('⚠', trapX, trapY);
            this.ctx.fillStyle = 'rgba(231, 76, 60, 0.4)';
        }
    }
    
    drawStartEnd() {
        const startX = (this.startPos.x + 0.5) * this.cellSize;
        const startY = (this.startPos.y + 0.5) * this.cellSize;
        const endX = (this.endPos.x + 0.5) * this.cellSize;
        const endY = (this.endPos.y + 0.5) * this.cellSize;
        const markerRadius = this.cellSize * 0.35;
        
        this.ctx.fillStyle = 'rgba(52, 152, 219, 0.3)';
        this.ctx.beginPath();
        this.ctx.arc(startX, startY, markerRadius, 0, Math.PI * 2);
        this.ctx.fill();
        
        this.ctx.fillStyle = '#3498db';
        this.ctx.font = `bold ${this.cellSize * 0.4}px Arial`;
        this.ctx.textAlign = 'center';
        this.ctx.textBaseline = 'middle';
        this.ctx.fillText('S', startX, startY);
        
        this.ctx.fillStyle = 'rgba(46, 204, 113, 0.3)';
        this.ctx.beginPath();
        this.ctx.arc(endX, endY, markerRadius, 0, Math.PI * 2);
        this.ctx.fill();
        
        this.ctx.fillStyle = '#27ae60';
        this.ctx.fillText('G', endX, endY);
    }
    
    drawBall() {
        const gradient = this.ctx.createRadialGradient(
            this.ball.x - this.ball.radius * 0.3,
            this.ball.y - this.ball.radius * 0.3,
            0,
            this.ball.x,
            this.ball.y,
            this.ball.radius
        );
        gradient.addColorStop(0, '#ff6b6b');
        gradient.addColorStop(0.7, '#ee5a5a');
        gradient.addColorStop(1, '#c0392b');
        
        this.ctx.fillStyle = gradient;
        this.ctx.beginPath();
        this.ctx.arc(this.ball.x, this.ball.y, this.ball.radius, 0, Math.PI * 2);
        this.ctx.fill();
        
        this.ctx.fillStyle = 'rgba(255, 255, 255, 0.4)';
        this.ctx.beginPath();
        this.ctx.arc(
            this.ball.x - this.ball.radius * 0.3,
            this.ball.y - this.ball.radius * 0.3,
            this.ball.radius * 0.3,
            0, Math.PI * 2
        );
        this.ctx.fill();
        
        this.ctx.strokeStyle = 'rgba(0, 0, 0, 0.2)';
        this.ctx.lineWidth = 1;
        this.ctx.beginPath();
        this.ctx.arc(this.ball.x, this.ball.y, this.ball.radius, 0, Math.PI * 2);
        this.ctx.stroke();
    }
    
    pauseGame() {
        if (this.gameState === 'playing') {
            this.gameState = 'paused';
            cancelAnimationFrame(this.gameLoopId);
            this.showScreen('pause-screen');
        }
    }
    
    resumeGame() {
        if (this.gameState === 'paused') {
            this.hideScreen('pause-screen');
            this.gameState = 'playing';
            this.lastTime = performance.now();
            this.gameLoop();
        }
    }
    
    goToMenu() {
        this.gameState = 'menu';
        cancelAnimationFrame(this.gameLoopId);
        this.customLevelData = null;
        this.currentLevelHash = null;
        
        this.hideAllScreens();
        this.showScreen('start-screen');
    }
    
    showScreen(screenId) {
        document.getElementById(screenId).classList.add('active');
    }
    
    hideScreen(screenId) {
        document.getElementById(screenId).classList.remove('active');
    }
    
    hideAllScreens() {
        document.querySelectorAll('.screen').forEach(screen => {
            screen.classList.remove('active');
        });
    }
    
    showEditor() {
        this.hideAllScreens();
        this.showScreen('editor-screen');
        this.initEditor();
    }
    
    initEditor() {
        this.editor.canvas = document.getElementById('editor-canvas');
        this.editor.ctx = this.editor.canvas.getContext('2d');
        
        const sizeSelect = document.getElementById('editor-size');
        this.editor.width = parseInt(sizeSelect.value);
        this.editor.height = parseInt(sizeSelect.value);
        
        this.resizeEditorCanvas();
        this.clearEditorMaze();
        this.setupEditorEvents();
        this.renderEditor();
    }
    
    resizeEditorCanvas() {
        const container = document.querySelector('#editor-screen .canvas-container');
        const maxWidth = Math.min(container.clientWidth - 20, 450);
        this.editor.cellSize = Math.floor(maxWidth / this.editor.width);
        
        this.editor.canvas.width = this.editor.width * this.editor.cellSize;
        this.editor.canvas.height = this.editor.height * this.editor.cellSize;
    }
    
    resizeEditor() {
        const sizeSelect = document.getElementById('editor-size');
        this.editor.width = parseInt(sizeSelect.value);
        this.editor.height = parseInt(sizeSelect.value);
        
        this.resizeEditorCanvas();
        this.clearEditorMaze();
        this.renderEditor();
    }
    
    clearEditorMaze() {
        this.editor.maze = [];
        
        for (let y = 0; y < this.editor.height; y++) {
            this.editor.maze[y] = [];
            for (let x = 0; x < this.editor.width; x++) {
                this.editor.maze[y][x] = {
                    x, y,
                    walls: {
                        top: y === 0,
                        right: x === this.editor.width - 1,
                        bottom: y === this.editor.height - 1,
                        left: x === 0
                    }
                };
            }
        }
        
        this.editor.startPos = null;
        this.editor.endPos = null;
        this.editor.traps = [];
    }
    
    clearEditor() {
        this.clearEditorMaze();
        this.renderEditor();
    }
    
    setupEditorEvents() {
        const canvas = this.editor.canvas;
        
        canvas.addEventListener('mousedown', (e) => {
            this.editor.isDrawing = true;
            this.handleEditorClick(e);
        });
        
        canvas.addEventListener('mousemove', (e) => {
            if (this.editor.isDrawing) {
                this.handleEditorClick(e);
            }
        });
        
        canvas.addEventListener('mouseup', () => {
            this.editor.isDrawing = false;
        });
        
        canvas.addEventListener('mouseleave', () => {
            this.editor.isDrawing = false;
        });
        
        canvas.addEventListener('touchstart', (e) => {
            e.preventDefault();
            this.editor.isDrawing = true;
            this.handleEditorTouch(e);
        });
        
        canvas.addEventListener('touchmove', (e) => {
            e.preventDefault();
            if (this.editor.isDrawing) {
                this.handleEditorTouch(e);
            }
        });
        
        canvas.addEventListener('touchend', () => {
            this.editor.isDrawing = false;
        });
    }
    
    handleEditorClick(e) {
        const rect = this.editor.canvas.getBoundingClientRect();
        const scaleX = this.editor.canvas.width / rect.width;
        const scaleY = this.editor.canvas.height / rect.height;
        
        const x = Math.floor((e.clientX - rect.left) * scaleX / this.editor.cellSize);
        const y = Math.floor((e.clientY - rect.top) * scaleY / this.editor.cellSize);
        
        if (x < 0 || x >= this.editor.width || y < 0 || y >= this.editor.height) return;
        
        this.applyEditorTool(x, y);
        this.renderEditor();
    }
    
    handleEditorTouch(e) {
        const touch = e.touches[0];
        const rect = this.editor.canvas.getBoundingClientRect();
        const scaleX = this.editor.canvas.width / rect.width;
        const scaleY = this.editor.canvas.height / rect.height;
        
        const x = Math.floor((touch.clientX - rect.left) * scaleX / this.editor.cellSize);
        const y = Math.floor((touch.clientY - rect.top) * scaleY / this.editor.cellSize);
        
        if (x < 0 || x >= this.editor.width || y < 0 || y >= this.editor.height) return;
        
        this.applyEditorTool(x, y);
        this.renderEditor();
    }
    
    applyEditorTool(x, y) {
        const tool = this.editor.currentTool;
        
        switch (tool) {
            case 'wall':
                this.addWall(x, y);
                break;
            case 'erase':
                this.removeWall(x, y);
                break;
            case 'start':
                this.setStart(x, y);
                break;
            case 'end':
                this.setEnd(x, y);
                break;
            case 'trap':
                this.toggleTrap(x, y);
                break;
        }
    }
    
    addWall(x, y) {
        const cell = this.editor.maze[y][x];
        
        if (y > 0) cell.walls.top = true;
        if (x < this.editor.width - 1) cell.walls.right = true;
        if (y < this.editor.height - 1) cell.walls.bottom = true;
        if (x > 0) cell.walls.left = true;
        
        if (y > 0) {
            this.editor.maze[y - 1][x].walls.bottom = true;
        }
        if (x < this.editor.width - 1) {
            this.editor.maze[y][x + 1].walls.left = true;
        }
        if (y < this.editor.height - 1) {
            this.editor.maze[y + 1][x].walls.top = true;
        }
        if (x > 0) {
            this.editor.maze[y][x - 1].walls.right = true;
        }
    }
    
    removeWall(x, y) {
        const cell = this.editor.maze[y][x];
        
        if (y > 0) {
            cell.walls.top = false;
            this.editor.maze[y - 1][x].walls.bottom = false;
        }
        if (x < this.editor.width - 1) {
            cell.walls.right = false;
            this.editor.maze[y][x + 1].walls.left = false;
        }
        if (y < this.editor.height - 1) {
            cell.walls.bottom = false;
            this.editor.maze[y + 1][x].walls.top = false;
        }
        if (x > 0) {
            cell.walls.left = false;
            this.editor.maze[y][x - 1].walls.right = false;
        }
    }
    
    setStart(x, y) {
        this.editor.startPos = { x, y };
    }
    
    setEnd(x, y) {
        this.editor.endPos = { x, y };
    }
    
    toggleTrap(x, y) {
        const index = this.editor.traps.findIndex(t => t.x === x && t.y === y);
        if (index >= 0) {
            this.editor.traps.splice(index, 1);
        } else {
            this.editor.traps.push({ x, y });
        }
    }
    
    renderEditor() {
        const ctx = this.editor.ctx;
        const cs = this.editor.cellSize;
        
        ctx.fillStyle = '#f5f5f5';
        ctx.fillRect(0, 0, this.editor.canvas.width, this.editor.canvas.height);
        
        ctx.strokeStyle = '#e0e0e0';
        ctx.lineWidth = 1;
        for (let y = 0; y <= this.editor.height; y++) {
            ctx.beginPath();
            ctx.moveTo(0, y * cs);
            ctx.lineTo(this.editor.canvas.width, y * cs);
            ctx.stroke();
        }
        for (let x = 0; x <= this.editor.width; x++) {
            ctx.beginPath();
            ctx.moveTo(x * cs, 0);
            ctx.lineTo(x * cs, this.editor.canvas.height);
            ctx.stroke();
        }
        
        ctx.strokeStyle = '#333';
        ctx.lineWidth = 4;
        ctx.lineCap = 'round';
        
        for (let y = 0; y < this.editor.height; y++) {
            for (let x = 0; x < this.editor.width; x++) {
                const cell = this.editor.maze[y][x];
                const left = x * cs;
                const top = y * cs;
                const right = left + cs;
                const bottom = top + cs;
                
                ctx.beginPath();
                
                if (cell.walls.top) {
                    ctx.moveTo(left, top);
                    ctx.lineTo(right, top);
                }
                if (cell.walls.right) {
                    ctx.moveTo(right, top);
                    ctx.lineTo(right, bottom);
                }
                if (cell.walls.bottom) {
                    ctx.moveTo(left, bottom);
                    ctx.lineTo(right, bottom);
                }
                if (cell.walls.left) {
                    ctx.moveTo(left, top);
                    ctx.lineTo(left, bottom);
                }
                
                ctx.stroke();
            }
        }
        
        for (const trap of this.editor.traps) {
            const tx = (trap.x + 0.5) * cs;
            const ty = (trap.y + 0.5) * cs;
            
            ctx.fillStyle = 'rgba(231, 76, 60, 0.4)';
            ctx.beginPath();
            ctx.arc(tx, ty, cs * 0.35, 0, Math.PI * 2);
            ctx.fill();
            
            ctx.fillStyle = '#e74c3c';
            ctx.font = `bold ${cs * 0.4}px Arial`;
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.fillText('⚠', tx, ty);
        }
        
        if (this.editor.startPos) {
            const sx = (this.editor.startPos.x + 0.5) * cs;
            const sy = (this.editor.startPos.y + 0.5) * cs;
            
            ctx.fillStyle = 'rgba(52, 152, 219, 0.4)';
            ctx.beginPath();
            ctx.arc(sx, sy, cs * 0.35, 0, Math.PI * 2);
            ctx.fill();
            
            ctx.fillStyle = '#3498db';
            ctx.font = `bold ${cs * 0.4}px Arial`;
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.fillText('S', sx, sy);
        }
        
        if (this.editor.endPos) {
            const ex = (this.editor.endPos.x + 0.5) * cs;
            const ey = (this.editor.endPos.y + 0.5) * cs;
            
            ctx.fillStyle = 'rgba(46, 204, 113, 0.4)';
            ctx.beginPath();
            ctx.arc(ex, ey, cs * 0.35, 0, Math.PI * 2);
            ctx.fill();
            
            ctx.fillStyle = '#27ae60';
            ctx.font = `bold ${cs * 0.4}px Arial`;
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.fillText('G', ex, ey);
        }
    }
    
    validateEditorLevel() {
        if (!this.editor.startPos) {
            return { valid: false, message: '请设置起点（S）' };
        }
        
        if (!this.editor.endPos) {
            return { valid: false, message: '请设置终点（G）' };
        }
        
        if (this.editor.startPos.x === this.editor.endPos.x && 
            this.editor.startPos.y === this.editor.endPos.y) {
            return { valid: false, message: '起点和终点不能在同一位置' };
        }
        
        if (!this.hasPath(this.editor.maze, this.editor.startPos, this.editor.endPos)) {
            return { valid: false, message: '起点到终点没有通路，请调整迷宫' };
        }
        
        return { valid: true };
    }
    
    testCustomLevel() {
        const validation = this.validateEditorLevel();
        
        if (!validation.valid) {
            alert(validation.message);
            return;
        }
        
        this.customLevelData = {
            width: this.editor.width,
            height: this.editor.height,
            maze: JSON.parse(JSON.stringify(this.editor.maze)),
            startPos: { ...this.editor.startPos },
            endPos: { ...this.editor.endPos },
            traps: JSON.parse(JSON.stringify(this.editor.traps))
        };
        
        this.currentLevelHash = this.generateLevelHash(this.customLevelData);
        
        this.startCustomGame();
    }
    
    generateShareCode() {
        const validation = this.validateEditorLevel();
        
        if (!validation.valid) {
            alert(validation.message);
            return;
        }
        
        const levelData = {
            width: this.editor.width,
            height: this.editor.height,
            maze: JSON.parse(JSON.stringify(this.editor.maze)),
            startPos: { ...this.editor.startPos },
            endPos: { ...this.editor.endPos },
            traps: JSON.parse(JSON.stringify(this.editor.traps))
        };
        
        const hash = this.generateLevelHash(levelData);
        const jsonStr = JSON.stringify(levelData);
        const compressed = this.encodeBase64(jsonStr);
        
        document.getElementById('share-code-input').value = compressed;
        document.getElementById('copy-message').style.display = 'none';
        this.showScreen('share-code-modal');
    }
    
    generateLevelHash(levelData) {
        const str = JSON.stringify({
            width: levelData.width,
            height: levelData.height,
            maze: levelData.maze,
            startPos: levelData.startPos,
            endPos: levelData.endPos
        });
        
        let hash = 0;
        for (let i = 0; i < str.length; i++) {
            const char = str.charCodeAt(i);
            hash = ((hash << 5) - hash) + char;
            hash = hash & hash;
        }
        
        return 'LVL_' + Math.abs(hash).toString(36).toUpperCase();
    }
    
    encodeBase64(str) {
        try {
            return btoa(encodeURIComponent(str).replace(/%([0-9A-F]{2})/g, (match, p1) => {
                return String.fromCharCode('0x' + p1);
            }));
        } catch (e) {
            console.error('Encode error:', e);
            return '';
        }
    }
    
    decodeBase64(encoded) {
        try {
            return decodeURIComponent(Array.prototype.map.call(atob(encoded), (c) => {
                return '%' + ('00' + c.charCodeAt(0).toString(16)).slice(-2);
            }).join(''));
        } catch (e) {
            console.error('Decode error:', e);
            return null;
        }
    }
    
    copyShareCode() {
        const input = document.getElementById('share-code-input');
        input.select();
        
        try {
            document.execCommand('copy');
            const message = document.getElementById('copy-message');
            message.textContent = '复制成功！';
            message.className = 'copy-message success';
            message.style.display = 'block';
        } catch (e) {
            const message = document.getElementById('copy-message');
            message.textContent = '复制失败，请手动复制';
            message.className = 'copy-message success';
            message.style.display = 'block';
        }
    }
    
    showChallengeScreen() {
        this.hideAllScreens();
        document.getElementById('challenge-code').value = '';
        document.getElementById('challenge-error').style.display = 'none';
        this.showScreen('challenge-screen');
    }
    
    startChallenge() {
        const code = document.getElementById('challenge-code').value.trim();
        
        if (!code) {
            document.getElementById('challenge-error').textContent = '请输入分享码';
            document.getElementById('challenge-error').classList.add('visible');
            return;
        }
        
        const decoded = this.decodeBase64(code);
        
        if (!decoded) {
            document.getElementById('challenge-error').textContent = '分享码格式无效';
            document.getElementById('challenge-error').classList.add('visible');
            return;
        }
        
        try {
            const levelData = JSON.parse(decoded);
            
            if (!levelData.width || !levelData.height || !levelData.maze || 
                !levelData.startPos || !levelData.endPos) {
                throw new Error('Invalid data structure');
            }
            
            this.customLevelData = levelData;
            this.currentLevelHash = this.generateLevelHash(levelData);
            
            document.getElementById('challenge-error').style.display = 'none';
            this.startCustomGame();
            
        } catch (e) {
            console.error('Parse error:', e);
            document.getElementById('challenge-error').textContent = '分享码解析失败';
            document.getElementById('challenge-error').classList.add('visible');
        }
    }
    
    async showLeaderboard() {
        this.hideAllScreens();
        this.showScreen('leaderboard-screen');
        
        const difficulty = document.getElementById('leaderboard-difficulty').value;
        if (difficulty === 'custom') {
            document.getElementById('custom-level-selector').style.display = 'block';
        } else {
            document.getElementById('custom-level-selector').style.display = 'none';
            await this.loadLeaderboard();
        }
    }
    
    async loadLeaderboard() {
        const difficulty = document.getElementById('leaderboard-difficulty').value;
        const table = document.getElementById('leaderboard-table');
        const tbody = document.getElementById('leaderboard-body');
        const empty = document.getElementById('leaderboard-empty');
        const loading = document.getElementById('leaderboard-loading');
        
        table.classList.remove('visible');
        empty.classList.remove('visible');
        loading.style.display = 'block';
        
        try {
            let url = `${this.API_BASE}/api/leaderboard?difficulty=${difficulty}&limit=20`;
            
            if (difficulty === 'custom' && this.currentLevelHash) {
                url += `&levelHash=${encodeURIComponent(this.currentLevelHash)}`;
            }
            
            const response = await fetch(url);
            
            if (response.ok) {
                const scores = await response.json();
                
                loading.style.display = 'none';
                
                if (scores.length === 0) {
                    empty.classList.add('visible');
                } else {
                    tbody.innerHTML = '';
                    
                    scores.forEach((score, index) => {
                        const row = document.createElement('tr');
                        row.innerHTML = `
                            <td>${index + 1}</td>
                            <td>${this.escapeHtml(score.name)}</td>
                            <td>${this.formatTime(score.time)}</td>
                            <td>${score.steps}</td>
                        `;
                        tbody.appendChild(row);
                    });
                    
                    table.classList.add('visible');
                }
            } else {
                throw new Error('Failed to load leaderboard');
            }
        } catch (error) {
            console.error('Error loading leaderboard:', error);
            loading.style.display = 'none';
            empty.textContent = '无法连接到服务器，请稍后再试';
            empty.classList.add('visible');
        }
    }
    
    async saveScore() {
        const nameInput = document.getElementById('player-name');
        const name = nameInput.value.trim();
        const message = document.getElementById('save-message');
        
        if (!name) {
            message.textContent = '请输入你的名字';
            message.className = 'save-message error';
            message.style.display = 'block';
            return;
        }
        
        try {
            const body = {
                name: name,
                time: this.timer,
                steps: this.steps,
                difficulty: this.customLevelData ? 'custom' : this.difficulty
            };
            
            if (this.currentLevelHash) {
                body.levelHash = this.currentLevelHash;
            }
            
            const response = await fetch(`${this.API_BASE}/api/score`, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json'
                },
                body: JSON.stringify(body)
            });
            
            if (response.ok) {
                message.textContent = '成绩保存成功！';
                message.className = 'save-message success';
                message.style.display = 'block';
                document.getElementById('save-score-btn').disabled = true;
                nameInput.disabled = true;
            } else {
                const error = await response.json();
                throw new Error(error.message || '保存失败');
            }
        } catch (error) {
            console.error('Error saving score:', error);
            message.textContent = '保存失败，请稍后再试';
            message.className = 'save-message error';
            message.style.display = 'block';
        }
    }
    
    escapeHtml(text) {
        const div = document.createElement('div');
        div.textContent = text;
        return div.innerHTML;
    }
}

document.addEventListener('DOMContentLoaded', () => {
    new MazeBallGame();
});
