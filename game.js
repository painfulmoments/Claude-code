// 游戏配置
const CONFIG = {
    roadWidth: 10,
    roadLength: 200,
    laneCount: 3,
    carWidth: 1.5,
    carHeight: 0.8,
    carLength: 2.5,
    baseSpeed: 0.5,
    maxSpeed: 2.0,
    acceleration: 0.02,
    deceleration: 0.01,
    lateralSpeed: 0.15
};

// 游戏状态
let gameState = {
    score: 0,
    speed: 0,
    isRunning: false,
    isGameOver: false,
    keys: {},
    playerX: 0
};

// Three.js 变量
let scene, camera, renderer;
let playerCar, road, roadLines = [];
let obstacles = [];
let roadSegments = [];

// 初始化场景
function initScene() {
    // 创建场景
    scene = new THREE.Scene();
    scene.fog = new THREE.Fog(0x87CEEB, 10, 100);

    // 创建相机
    camera = new THREE.PerspectiveCamera(
        75,
        window.innerWidth / window.innerHeight,
        0.1,
        1000
    );
    camera.position.set(0, 8, -10);
    camera.lookAt(0, 0, 0);

    // 创建渲染器
    renderer = new THREE.WebGLRenderer({ antialias: true });
    renderer.setSize(window.innerWidth, window.innerHeight);
    renderer.shadowMap.enabled = true;
    document.getElementById('gameContainer').appendChild(renderer.domElement);

    // 添加光源
    const ambientLight = new THREE.AmbientLight(0xffffff, 0.6);
    scene.add(ambientLight);

    const directionalLight = new THREE.DirectionalLight(0xffffff, 0.8);
    directionalLight.position.set(5, 10, 5);
    directionalLight.castShadow = true;
    scene.add(directionalLight);

    // 创建玩家车辆
    createPlayerCar();

    // 创建道路
    createRoad();

    // 窗口大小调整
    window.addEventListener('resize', onWindowResize);
}

// 创建玩家车辆
function createPlayerCar() {
    const carGroup = new THREE.Group();

    // 车身
    const bodyGeometry = new THREE.BoxGeometry(
        CONFIG.carWidth,
        CONFIG.carHeight,
        CONFIG.carLength
    );
    const bodyMaterial = new THREE.MeshPhongMaterial({ color: 0xff3333 });
    const body = new THREE.Mesh(bodyGeometry, bodyMaterial);
    body.castShadow = true;
    carGroup.add(body);

    // 车窗
    const windowGeometry = new THREE.BoxGeometry(
        CONFIG.carWidth * 0.8,
        CONFIG.carHeight * 0.5,
        CONFIG.carLength * 0.4
    );
    const windowMaterial = new THREE.MeshPhongMaterial({
        color: 0x333333,
        transparent: true,
        opacity: 0.6
    });
    const windowMesh = new THREE.Mesh(windowGeometry, windowMaterial);
    windowMesh.position.y = CONFIG.carHeight * 0.5;
    windowMesh.position.z = -CONFIG.carLength * 0.1;
    carGroup.add(windowMesh);

    // 车轮
    const wheelGeometry = new THREE.CylinderGeometry(0.3, 0.3, 0.2, 16);
    const wheelMaterial = new THREE.MeshPhongMaterial({ color: 0x222222 });

    const wheelPositions = [
        [-CONFIG.carWidth / 2 - 0.1, -CONFIG.carHeight / 2, CONFIG.carLength / 3],
        [CONFIG.carWidth / 2 + 0.1, -CONFIG.carHeight / 2, CONFIG.carLength / 3],
        [-CONFIG.carWidth / 2 - 0.1, -CONFIG.carHeight / 2, -CONFIG.carLength / 3],
        [CONFIG.carWidth / 2 + 0.1, -CONFIG.carHeight / 2, -CONFIG.carLength / 3]
    ];

    wheelPositions.forEach(pos => {
        const wheel = new THREE.Mesh(wheelGeometry, wheelMaterial);
        wheel.position.set(pos[0], pos[1], pos[2]);
        wheel.rotation.z = Math.PI / 2;
        wheel.castShadow = true;
        carGroup.add(wheel);
    });

    carGroup.position.set(0, 0.5, -5);
    scene.add(carGroup);
    playerCar = carGroup;
}

// 创建道路
function createRoad() {
    // 地面（草地）
    const groundGeometry = new THREE.PlaneGeometry(100, CONFIG.roadLength);
    const groundMaterial = new THREE.MeshPhongMaterial({ color: 0x228B22 });
    const ground = new THREE.Mesh(groundGeometry, groundMaterial);
    ground.rotation.x = -Math.PI / 2;
    ground.receiveShadow = true;
    scene.add(ground);

    // 道路
    const roadGeometry = new THREE.PlaneGeometry(CONFIG.roadWidth, CONFIG.roadLength);
    const roadMaterial = new THREE.MeshPhongMaterial({ color: 0x333333 });
    road = new THREE.Mesh(roadGeometry, roadMaterial);
    road.rotation.x = -Math.PI / 2;
    road.position.y = 0.01;
    road.receiveShadow = true;
    scene.add(road);

    // 道路分隔线
    createRoadLines();

    // 路边
    const curbGeometry = new THREE.BoxGeometry(0.3, 0.2, CONFIG.roadLength);
    const curbMaterial = new THREE.MeshPhongMaterial({ color: 0xdddddd });

    const leftCurb = new THREE.Mesh(curbGeometry, curbMaterial);
    leftCurb.position.set(-CONFIG.roadWidth / 2, 0.1, 0);
    scene.add(leftCurb);

    const rightCurb = new THREE.Mesh(curbGeometry, curbMaterial);
    rightCurb.position.set(CONFIG.roadWidth / 2, 0.1, 0);
    scene.add(rightCurb);
}

// 创建道路分隔线
function createRoadLines() {
    const lineWidth = 0.2;
    const lineLength = 3;
    const lineGap = 2;
    const lineGeometry = new THREE.PlaneGeometry(lineWidth, lineLength);
    const lineMaterial = new THREE.MeshBasicMaterial({ color: 0xffff00 });

    const laneWidth = CONFIG.roadWidth / CONFIG.laneCount;

    for (let lane = 1; lane < CONFIG.laneCount; lane++) {
        const x = -CONFIG.roadWidth / 2 + lane * laneWidth;

        for (let z = -CONFIG.roadLength / 2; z < CONFIG.roadLength / 2; z += lineLength + lineGap) {
            const line = new THREE.Mesh(lineGeometry, lineMaterial);
            line.rotation.x = -Math.PI / 2;
            line.position.set(x, 0.02, z);
            scene.add(line);
            roadLines.push(line);
        }
    }
}

// 创建障碍物车辆
function createObstacleCar() {
    const carGroup = new THREE.Group();

    // 随机颜色
    const colors = [0x3333ff, 0x33ff33, 0xffff33, 0xff33ff, 0x33ffff, 0xffffff];
    const randomColor = colors[Math.floor(Math.random() * colors.length)];

    // 车身
    const bodyGeometry = new THREE.BoxGeometry(
        CONFIG.carWidth,
        CONFIG.carHeight,
        CONFIG.carLength
    );
    const bodyMaterial = new THREE.MeshPhongMaterial({ color: randomColor });
    const body = new THREE.Mesh(bodyGeometry, bodyMaterial);
    body.castShadow = true;
    carGroup.add(body);

    // 车窗
    const windowGeometry = new THREE.BoxGeometry(
        CONFIG.carWidth * 0.8,
        CONFIG.carHeight * 0.5,
        CONFIG.carLength * 0.4
    );
    const windowMaterial = new THREE.MeshPhongMaterial({
        color: 0x333333,
        transparent: true,
        opacity: 0.6
    });
    const windowMesh = new THREE.Mesh(windowGeometry, windowMaterial);
    windowMesh.position.y = CONFIG.carHeight * 0.5;
    windowMesh.position.z = CONFIG.carLength * 0.1;
    carGroup.add(windowMesh);

    // 车轮
    const wheelGeometry = new THREE.CylinderGeometry(0.3, 0.3, 0.2, 16);
    const wheelMaterial = new THREE.MeshPhongMaterial({ color: 0x222222 });

    const wheelPositions = [
        [-CONFIG.carWidth / 2 - 0.1, -CONFIG.carHeight / 2, CONFIG.carLength / 3],
        [CONFIG.carWidth / 2 + 0.1, -CONFIG.carHeight / 2, CONFIG.carLength / 3],
        [-CONFIG.carWidth / 2 - 0.1, -CONFIG.carHeight / 2, -CONFIG.carLength / 3],
        [CONFIG.carWidth / 2 + 0.1, -CONFIG.carHeight / 2, -CONFIG.carLength / 3]
    ];

    wheelPositions.forEach(pos => {
        const wheel = new THREE.Mesh(wheelGeometry, wheelMaterial);
        wheel.position.set(pos[0], pos[1], pos[2]);
        wheel.rotation.z = Math.PI / 2;
        wheel.castShadow = true;
        carGroup.add(wheel);
    });

    // 随机车道
    const lane = Math.floor(Math.random() * CONFIG.laneCount);
    const laneWidth = CONFIG.roadWidth / CONFIG.laneCount;
    const x = -CONFIG.roadWidth / 2 + lane * laneWidth + laneWidth / 2;

    carGroup.position.set(x, 0.5, 50);
    scene.add(carGroup);

    obstacles.push({
        mesh: carGroup,
        lane: lane,
        speed: CONFIG.baseSpeed * (0.3 + Math.random() * 0.4)
    });
}

// 键盘事件
function setupControls() {
    document.addEventListener('keydown', (e) => {
        gameState.keys[e.key.toLowerCase()] = true;
    });

    document.addEventListener('keyup', (e) => {
        gameState.keys[e.key.toLowerCase()] = false;
    });
}

// 更新玩家车辆
function updatePlayer() {
    // 加速/减速
    if (gameState.keys['w']) {
        gameState.speed = Math.min(gameState.speed + CONFIG.acceleration, CONFIG.maxSpeed);
    } else if (gameState.keys['s']) {
        gameState.speed = Math.max(gameState.speed - CONFIG.acceleration, 0);
    } else {
        // 自然减速
        gameState.speed = Math.max(gameState.speed - CONFIG.deceleration, CONFIG.baseSpeed);
    }

    // 左右移动
    const laneWidth = CONFIG.roadWidth / CONFIG.laneCount;
    const maxX = CONFIG.roadWidth / 2 - laneWidth / 2;
    const minX = -CONFIG.roadWidth / 2 + laneWidth / 2;

    if (gameState.keys['a']) {
        gameState.playerX = Math.max(gameState.playerX - CONFIG.lateralSpeed, minX);
    }
    if (gameState.keys['d']) {
        gameState.playerX = Math.min(gameState.playerX + CONFIG.lateralSpeed, maxX);
    }

    playerCar.position.x = gameState.playerX;
}

// 更新道路线条（产生移动效果）
function updateRoadLines() {
    roadLines.forEach(line => {
        line.position.z -= gameState.speed;
        if (line.position.z < -CONFIG.roadLength / 2) {
            line.position.z += CONFIG.roadLength;
        }
    });
}

// 更新障碍物
function updateObstacles() {
    // 移动现有障碍物
    for (let i = obstacles.length - 1; i >= 0; i--) {
        const obstacle = obstacles[i];
        obstacle.mesh.position.z -= gameState.speed + obstacle.speed;

        // 移除超出范围的障碍物
        if (obstacle.mesh.position.z < -20) {
            scene.remove(obstacle.mesh);
            obstacles.splice(i, 1);
            gameState.score += 10;
        }
    }

    // 随机生成新障碍物
    if (Math.random() < 0.02 && obstacles.length < 8) {
        createObstacleCar();
    }
}

// 碰撞检测
function checkCollisions() {
    const playerBox = new THREE.Box3().setFromObject(playerCar);

    for (let obstacle of obstacles) {
        const obstacleBox = new THREE.Box3().setFromObject(obstacle.mesh);

        if (playerBox.intersectsBox(obstacleBox)) {
            gameOver();
            return true;
        }
    }
    return false;
}

// 更新UI
function updateUI() {
    document.getElementById('score').textContent = `分数: ${gameState.score}`;
    document.getElementById('speed').textContent = `速度: ${Math.round(gameState.speed * 100)} km/h`;
}

// 游戏循环
function gameLoop() {
    if (!gameState.isRunning) return;

    updatePlayer();
    updateRoadLines();
    updateObstacles();
    checkCollisions();
    updateUI();

    // 根据速度更新分数
    gameState.score += Math.floor(gameState.speed * 0.1);

    renderer.render(scene, camera);
    requestAnimationFrame(gameLoop);
}

// 开始游戏
function startGame() {
    gameState = {
        score: 0,
        speed: CONFIG.baseSpeed,
        isRunning: true,
        isGameOver: false,
        keys: {},
        playerX: 0
    };

    // 清除所有障碍物
    obstacles.forEach(obstacle => scene.remove(obstacle.mesh));
    obstacles = [];

    // 重置玩家位置
    playerCar.position.set(0, 0.5, -5);

    document.getElementById('startScreen').style.display = 'none';
    document.getElementById('gameOver').style.display = 'none';

    gameLoop();
}

// 游戏结束
function gameOver() {
    gameState.isRunning = false;
    gameState.isGameOver = true;

    document.getElementById('finalScore').textContent = `你的分数: ${gameState.score}`;
    document.getElementById('gameOver').style.display = 'block';
}

// 窗口大小调整
function onWindowResize() {
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(window.innerWidth, window.innerHeight);
}

// 初始化游戏
function init() {
    initScene();
    setupControls();

    document.getElementById('startBtn').addEventListener('click', startGame);
    document.getElementById('restartBtn').addEventListener('click', startGame);

    // 开始渲染（但游戏未开始）
    function previewLoop() {
        if (!gameState.isRunning) {
            updateRoadLines();
            renderer.render(scene, camera);
            requestAnimationFrame(previewLoop);
        }
    }

    gameState.speed = CONFIG.baseSpeed * 0.5;
    previewLoop();
}

// 页面加载完成后初始化
window.addEventListener('load', init);
