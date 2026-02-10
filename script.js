// 1. 무전기 채널 (모든 창이 같은 채널을 공유)
const bc = new BroadcastChannel('roulette_channel');

// 2. 데이터 초기값 및 로드
let config = JSON.parse(localStorage.getItem('rouletteConfig')) || {
    minDonation: 1000,
    gradeChance: { star1: 70, star2: 25, star3: 5 },
    options: {
        star1: [{n: "꽝", w: 80}],
        star2: [{n: "간식", w: 50}],
        star3: [{n: "치킨", w: 100}]
    }
};

let donationQueue = [];
let isRunning = false;

window.onload = function() {
    const adminPanel = document.getElementById('admin-panel');
    if (adminPanel) {
        document.getElementById('min-don').value = config.minDonation;
        document.getElementById('p-star1').value = config.gradeChance.star1;
        document.getElementById('p-star2').value = config.gradeChance.star2;
        document.getElementById('p-star3').value = config.gradeChance.star3;
        renderOptions();
    }
};

// --- [관리자 전용 함수] ---
function renderOptions() {
    const listDiv = document.getElementById('option-list');
    if(!listDiv) return;
    listDiv.innerHTML = "<div style='margin:10px 0; font-weight:bold;'>현재 등록된 옵션:</div>";
    ['star1', 'star2', 'star3'].forEach(grade => {
        config.options[grade].forEach((opt, idx) => {
            const gradeName = grade === 'star1' ? '1성' : grade === 'star2' ? '2성' : '3성';
            listDiv.innerHTML += `
                <div style="display:flex; justify-content:space-between; background:#fff; padding:6px; margin:3px 0; border:1px solid #ddd; font-size:13px; color:#333;">
                    <span>[${gradeName}] ${opt.n} (가중치:${opt.w})</span>
                    <button onclick="deleteOption('${grade}', ${idx})" style="background:red; color:white; border:none; padding:2px 5px; cursor:pointer;">삭제</button>
                </div>`;
        });
    });
}

window.addOption = function() {
    const grade = document.getElementById('add-grade').value;
    const n = document.getElementById('opt-name').value;
    const w = Number(document.getElementById('opt-weight').value);
    if(n && w > 0) {
        config.options[grade].push({n, w});
        localStorage.setItem('rouletteConfig', JSON.stringify(config));
        renderOptions();
    }
};

window.deleteOption = function(grade, idx) {
    config.options[grade].splice(idx, 1);
    localStorage.setItem('rouletteConfig', JSON.stringify(config));
    renderOptions();
};

window.saveAndApply = function() {
    config.minDonation = Number(document.getElementById('min-don').value);
    config.gradeChance.star1 = Number(document.getElementById('p-star1').value);
    config.gradeChance.star2 = Number(document.getElementById('p-star2').value);
    config.gradeChance.star3 = Number(document.getElementById('p-star3').value);
    localStorage.setItem('rouletteConfig', JSON.stringify(config));
    alert("설정 완료! 이제 방송 창에서 테스트해보세요.");
};

// --- [무전기 시스템] ---

// 신호 보내기 (테스트 버튼 클릭 시)
window.onDonation = function(amount) {
    if (amount < config.minDonation) return;
    
    // 무조건 신호를 쏨
    bc.postMessage({ type: 'START_ROULETTE', amount: amount });
};

// 신호 받기 (모든 창이 받지만, overlay만 실행함)
bc.onmessage = (event) => {
    if (event.data.type === 'START_ROULETTE') {
        const container = document.getElementById('roulette-container');
        // 중요: 화면에 룰렛 박스(roulette-container)가 있는 창에서만 실행!
        if (container) {
            donationQueue.push(event.data.amount);
            if (!isRunning) processQueue();
        }
    }
};

// --- [룰렛 연출 로직] ---

async function processQueue() {
    if (donationQueue.length === 0) { isRunning = false; return; }
    isRunning = true;
    await runRoulette(donationQueue.shift());
    processQueue();
}

function runRoulette(amount) {
    return new Promise((resolve) => {
        const container = document.getElementById('roulette-container');
        
        // 등급 및 당첨자 선정
        const rand = Math.random() * 100;
        let grade = "star1";
        if (rand < config.gradeChance.star3) grade = "star3";
        else if (rand < config.gradeChance.star3 + config.gradeChance.star2) grade = "star2";

        const pool = config.options[grade];
        const totalW = pool.reduce((sum, o) => sum + o.w, 0);
        let r = Math.random() * totalW;
        let winner = pool[0].n;
        for (const opt of pool) {
            if (r < opt.w) { winner = opt.n; break; }
            r -= opt.w;
        }

        // 애니메이션 시작
        container.classList.remove('hidden');
        document.getElementById('star-display').innerHTML = "★".repeat(grade.replace('star',''));
        document.getElementById('jackpot-box').className = grade;
        document.getElementById('star-display').className = grade;

        const strip = document.getElementById('slot-strip');
        strip.style.transition = 'none';
        strip.style.top = '0';
        
        let html = '';
        for(let i=0; i<40; i++) {
            const randOpt = pool[Math.floor(Math.random() * pool.length)].n;
            html += `<div class="item">${randOpt}</div>`;
        }
        html += `<div class="item">${winner}</div>`;
        strip.innerHTML = html;

        setTimeout(() => {
            strip.style.transition = 'top 3s cubic-bezier(0.1, 0, 0.1, 1)';
            strip.style.top = `-${40 * 140}px`;
        }, 50);

        setTimeout(() => {
            container.classList.add('hidden');
            setTimeout(() => resolve(), 500);
        }, 4000);
    });
}