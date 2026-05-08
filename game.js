const canvas = document.getElementById('gameCanvas');
const ctx = canvas.getContext('2d');
const W = canvas.width;
const H = canvas.height;
const TILE = 40;
const COLS = W / TILE;
const ROWS = H / TILE;

let score = 0;
let lives = 3;
let level = 1;
let gameRunning = true;
let keys = {};

// MAP: 0=empty, 1=brick, 2=steel
const maps = [
    [
        [0,0,0,0,0,0,0,0,0,0,0,0,0,0,0],
        [0,0,1,0,0,1,0,0,0,1,0,0,1,0,0],
        [0,0,1,0,0,1,0,1,0,1,0,0,1,0,0],
        [0,0,1,1,0,1,0,1,0,1,0,1,1,0,0],
        [0,0,0,0,0,0,0,1,0,0,0,0,0,0,0],
        [1,0,0,2,2,0,0,0,0,0,2,2,0,0,1],
        [0,0,0,0,0,0,1,1,1,0,0,0,0,0,0],
        [0,0,1,0,0,0,0,0,0,0,0,0,1,0,0],
        [0,0,1,0,1,1,0,0,0,1,1,0,1,0,0],
        [0,0,0,0,0,0,0,0,0,0,0,0,0,0,0],
        [0,1,1,0,0,2,0,0,0,2,0,0,1,1,0],
        [0,0,0,0,0,0,0,1,0,0,0,0,0,0,0],
        [0,0,1,0,0,1,0,1,0,1,0,0,1,0,0],
        [0,0,0,0,0,0,0,0,0,0,0,0,0,0,0],
        [0,0,0,0,0,0,0,0,0,0,0,0,0,0,0],
    ],
    [
        [0,0,0,0,0,0,0,0,0,0,0,0,0,0,0],
        [0,1,0,1,0,1,0,1,0,1,0,1,0,1,0],
        [0,0,0,0,0,0,0,0,0,0,0,0,0,0,0],
        [0,1,0,2,0,1,1,1,1,1,0,2,0,1,0],
        [0,0,0,0,0,0,0,0,0,0,0,0,0,0,0],
        [2,0,1,0,1,0,0,0,0,0,1,0,1,0,2],
        [0,0,1,0,0,0,2,2,2,0,0,0,1,0,0],
        [0,0,0,0,1,0,0,0,0,0,1,0,0,0,0],
        [0,0,1,0,1,0,0,0,0,0,1,0,1,0,0],
        [0,0,1,0,0,0,1,0,1,0,0,0,1,0,0],
        [0,0,0,0,0,0,0,0,0,0,0,0,0,0,0],
        [0,1,0,2,0,1,0,1,0,1,0,2,0,1,0],
        [0,0,0,0,0,0,0,0,0,0,0,0,0,0,0],
        [0,0,0,0,0,0,0,0,0,0,0,0,0,0,0],
        [0,0,0,0,0,0,0,0,0,0,0,0,0,0,0],
    ]
];

let map = [];
let player, enemies, bullets, particles;

function initGame() {
    map = JSON.parse(JSON.stringify(maps[(level - 1) % maps.length]));
    bullets = [];
    particles = [];
    enemies = [];

    player = {
        x: 7 * TILE, y: 13 * TILE,
        dir: 'up', speed: 2.5,
        cooldown: 0, color: '#4ecdc4', alive: true
    };

    const enemyPositions = [[1,0],[7,0],[13,0]];
    const enemyCount = 2 + level;
    for (let i = 0; i < Math.min(enemyCount, 5); i++) {
        const pos = enemyPositions[i % enemyPositions.length];
        enemies.push({
            x: pos[0] * TILE, y: pos[1] * TILE,
            dir: 'down', speed: 1.2 + level * 0.2,
            cooldown: 0, color: '#e94560', alive: true,
            moveTimer: 0, moveInterval: 60 + Math.random() * 60
        });
    }
}

function drawTile(x, y, type) {
    const px = x * TILE, py = y * TILE;
    if (type === 1) {
        ctx.fillStyle = '#c0392b';
        ctx.fillRect(px, py, TILE, TILE);
        ctx.strokeStyle = '#922b21';
        ctx.lineWidth = 1;
        for (let i = 0; i < 4; i++) {
            ctx.strokeRect(px + (i % 2) * 20, py + Math.floor(i / 2) * 20, 20, 20);
        }
    } else if (type === 2) {
        ctx.fillStyle = '#7f8c8d';
        ctx.fillRect(px, py, TILE, TILE);
        ctx.fillStyle = '#95a5a6';
        ctx.fillRect(px + 2, py + 2, TILE - 4, TILE - 4);
    }
}

function drawTank(tank) {
    if (!tank.alive) return;
    const cx = tank.x + TILE / 2;
    const cy = tank.y + TILE / 2;

    ctx.fillStyle = tank.color;
    ctx.fillRect(tank.x + 4, tank.y + 4, TILE - 8, TILE - 8);

    ctx.fillStyle = '#fff';
    const barrelW = 6, barrelH = 16;
    ctx.save();
    ctx.translate(cx, cy);
    const angles = { up: 0, down: Math.PI, left: -Math.PI/2, right: Math.PI/2 };
    ctx.rotate(angles[tank.dir]);
    ctx.fillRect(-barrelW/2, -TILE/2 + 2, barrelW, barrelH);
    ctx.restore();

    ctx.fillStyle = 'rgba(255,255,255,0.3)';
    ctx.beginPath();
    ctx.arc(cx, cy, 8, 0, Math.PI * 2);
    ctx.fill();
}

function moveTank(tank, dir) {
    let nx = tank.x, ny = tank.y;
    const spd = tank.speed;
    if (dir === 'up') ny -= spd;
    if (dir === 'down') ny += spd;
    if (dir === 'left') nx -= spd;
    if (dir === 'right') nx += spd;
    tank.dir = dir;

    if (nx < 0 || ny < 0 || nx + TILE > W || ny + TILE > H) return;
    if (!collideWithMap(nx, ny)) {
        tank.x = nx;
        tank.y = ny;
    }
}

function collideWithMap(x, y) {
    const margin = 2;
    const left = Math.floor((x + margin) / TILE);
    const right = Math.floor((x + TILE - 1 - margin) / TILE);
    const top = Math.floor((y + margin) / TILE);
    const bottom = Math.floor((y + TILE - 1 - margin) / TILE);

    for (let r = top; r <= bottom; r++) {
        for (let c = left; c <= right; c++) {
            if (r >= 0 && r < ROWS && c >= 0 && c < COLS && map[r][c] > 0) return true;
        }
    }
    return false;
}

function shoot(tank, isPlayer) {
    if (tank.cooldown > 0) return;
    const cx = tank.x + TILE / 2;
    const cy = tank.y + TILE / 2;
    let vx = 0, vy = 0;
    const spd = 5;
    if (tank.dir === 'up') vy = -spd;
    if (tank.dir === 'down') vy = spd;
    if (tank.dir === 'left') vx = -spd;
    if (tank.dir === 'right') vx = spd;

    bullets.push({ x: cx - 3, y: cy - 3, vx, vy, isPlayer, size: 6 });
    tank.cooldown = isPlayer ? 15 : 40;
}

function updateBullets() {
    for (let i = bullets.length - 1; i >= 0; i--) {
        const b = bullets[i];
        b.x += b.vx;
        b.y += b.vy;

        if (b.x < 0 || b.x > W || b.y < 0 || b.y > H) {
            bullets.splice(i, 1);
            continue;
        }

        const col = Math.floor(b.x / TILE);
        const row = Math.floor(b.y / TILE);
        if (row >= 0 && row < ROWS && col >= 0 && col < COLS && map[row][col] > 0) {
            if (map[row][col] === 1) {
                map[row][col] = 0;
                spawnParticles(col * TILE + TILE/2, row * TILE + TILE/2, '#c0392b');
            } else {
                spawnParticles(b.x, b.y, '#95a5a6');
            }
            bullets.splice(i, 1);
            continue;
        }

        if (b.isPlayer) {
            for (let e of enemies) {
                if (e.alive && hitTest(b, e)) {
                    e.alive = false;
                    score += 100;
                    spawnParticles(e.x + TILE/2, e.y + TILE/2, '#e94560');
                    bullets.splice(i, 1);
                    break;
                }
            }
        } else {
            if (player.alive && hitTest(b, player)) {
                lives--;
                spawnParticles(player.x + TILE/2, player.y + TILE/2, '#4ecdc4');
                bullets.splice(i, 1);
                if (lives <= 0) {
                    gameOver(false);
                } else {
                    player.x = 7 * TILE;
                    player.y = 13 * TILE;
                    player.dir = 'up';
                }
            }
        }
    }
}

function hitTest(bullet, tank) {
    return bullet.x > tank.x && bullet.x < tank.x + TILE &&
           bullet.y > tank.y && bullet.y < tank.y + TILE;
}

function spawnParticles(x, y, color) {
    for (let i = 0; i < 8; i++) {
        const angle = (Math.PI * 2 / 8) * i;
        particles.push({
            x, y,
            vx: Math.cos(angle) * (2 + Math.random() * 2),
            vy: Math.sin(angle) * (2 + Math.random() * 2),
            life: 20 + Math.random() * 10,
            color
        });
    }
}

function updateParticles() {
    for (let i = particles.length - 1; i >= 0; i--) {
        const p = particles[i];
        p.x += p.vx;
        p.y += p.vy;
        p.life--;
        if (p.life <= 0) particles.splice(i, 1);
    }
}

function updateEnemies() {
    const dirs = ['up', 'down', 'left', 'right'];
    for (let e of enemies) {
        if (!e.alive) continue;
        e.cooldown = Math.max(0, e.cooldown - 1);
        e.moveTimer++;

        if (e.moveTimer >= e.moveInterval) {
            e.moveTimer = 0;
            e.dir = dirs[Math.floor(Math.random() * 4)];
            e.moveInterval = 60 + Math.random() * 60;
        }

        moveTank(e, e.dir);

        if (Math.random() < 0.02) shoot(e, false);
    }
}

function gameOver(won) {
    gameRunning = false;
    const overlay = document.getElementById('gameOver');
    overlay.style.display = 'flex';
    document.getElementById('endTitle').textContent = won ? '恭喜过关！' : '游戏结束';
    document.getElementById('endScore').textContent = '最终得分: ' + score;
}

function restartGame() {
    score = 0;
    lives = 3;
    level = 1;
    gameRunning = true;
    document.getElementById('gameOver').style.display = 'none';
    initGame();
}

function nextLevel() {
    level++;
    initGame();
}

function update() {
    if (!gameRunning) return;

    if (keys['w'] || keys['W'] || keys['ArrowUp']) moveTank(player, 'up');
    if (keys['s'] || keys['S'] || keys['ArrowDown']) moveTank(player, 'down');
    if (keys['a'] || keys['A'] || keys['ArrowLeft']) moveTank(player, 'left');
    if (keys['d'] || keys['D'] || keys['ArrowRight']) moveTank(player, 'right');
    if (keys[' ']) shoot(player, true);

    player.cooldown = Math.max(0, player.cooldown - 1);
    updateEnemies();
    updateBullets();
    updateParticles();

    if (enemies.every(e => !e.alive)) {
        if (level < maps.length) {
            nextLevel();
        } else {
            gameOver(true);
        }
    }
}

function draw() {
    ctx.clearRect(0, 0, W, H);

    for (let r = 0; r < ROWS; r++) {
        for (let c = 0; c < COLS; c++) {
            if (map[r][c] > 0) drawTile(c, r, map[r][c]);
        }
    }

    drawTank(player);
    enemies.forEach(e => drawTank(e));

    ctx.fillStyle = '#f39c12';
    bullets.forEach(b => {
        ctx.beginPath();
        ctx.arc(b.x + b.size/2, b.y + b.size/2, b.size/2, 0, Math.PI * 2);
        ctx.fill();
    });

    particles.forEach(p => {
        ctx.globalAlpha = p.life / 30;
        ctx.fillStyle = p.color;
        ctx.fillRect(p.x - 3, p.y - 3, 6, 6);
    });
    ctx.globalAlpha = 1;

    document.getElementById('scoreDisplay').textContent = '得分: ' + score;
    document.getElementById('lifeDisplay').textContent = '生命: ' + lives;
    document.getElementById('levelDisplay').textContent = '关卡: ' + level;
}

function gameLoop() {
    update();
    draw();
    requestAnimationFrame(gameLoop);
}

document.addEventListener('keydown', e => { keys[e.key] = true; e.preventDefault(); });
document.addEventListener('keyup', e => { keys[e.key] = false; });

initGame();
gameLoop();
