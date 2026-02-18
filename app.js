// ============================================================
// MuscleTrack - Suivi de Progression Musculation
// ============================================================

(function () {
    'use strict';

    // --- Data Layer (localStorage) ---
    const STORAGE_KEYS = {
        plan: 'muscletrack_plan',
        logs: 'muscletrack_logs',
    };

    function loadPlan() {
        const raw = localStorage.getItem(STORAGE_KEYS.plan);
        return raw ? JSON.parse(raw) : [];
    }

    function savePlan(plan) {
        localStorage.setItem(STORAGE_KEYS.plan, JSON.stringify(plan));
    }

    function loadLogs() {
        const raw = localStorage.getItem(STORAGE_KEYS.logs);
        return raw ? JSON.parse(raw) : [];
    }

    function saveLogs(logs) {
        localStorage.setItem(STORAGE_KEYS.logs, JSON.stringify(logs));
    }

    // --- Navigation ---
    const navButtons = document.querySelectorAll('.nav-btn');
    const views = document.querySelectorAll('.view');

    navButtons.forEach(btn => {
        btn.addEventListener('click', () => {
            const target = btn.dataset.view;
            navButtons.forEach(b => b.classList.remove('active'));
            views.forEach(v => v.classList.remove('active'));
            btn.classList.add('active');
            document.getElementById('view-' + target).classList.add('active');

            if (target === 'dashboard') renderDashboard();
            if (target === 'plan') renderPlan();
            if (target === 'log') initLogView();
            if (target === 'progress') initProgressView();
            if (target === 'records') renderRecords();
        });
    });

    // --- Toast ---
    function showToast(message) {
        let toast = document.querySelector('.toast');
        if (!toast) {
            toast = document.createElement('div');
            toast.className = 'toast';
            document.body.appendChild(toast);
        }
        toast.textContent = message;
        toast.classList.add('show');
        setTimeout(() => toast.classList.remove('show'), 2000);
    }

    // --- Modal helpers ---
    function openModal(id) {
        document.getElementById(id).classList.add('active');
    }

    function closeModal(id) {
        document.getElementById(id).classList.remove('active');
    }

    document.querySelectorAll('.modal-cancel').forEach(btn => {
        btn.addEventListener('click', () => {
            btn.closest('.modal').classList.remove('active');
        });
    });

    document.querySelectorAll('.modal').forEach(modal => {
        modal.addEventListener('click', (e) => {
            if (e.target === modal) modal.classList.remove('active');
        });
    });

    // ============================================================
    // PLAN MODULE
    // ============================================================
    let currentDayIndex = null;

    document.getElementById('add-day-btn').addEventListener('click', () => {
        document.getElementById('day-muscle').value = '';
        openModal('modal-add-day');
    });

    document.getElementById('save-day-btn').addEventListener('click', () => {
        const day = document.getElementById('day-select').value;
        const muscle = document.getElementById('day-muscle').value.trim();
        if (!muscle) return;

        const plan = loadPlan();
        plan.push({ day, muscle, exercises: [] });
        savePlan(plan);
        closeModal('modal-add-day');
        renderPlan();
        showToast('Jour ajouté !');
    });

    document.getElementById('save-exercise-btn').addEventListener('click', () => {
        const name = document.getElementById('exercise-name').value.trim();
        if (!name || currentDayIndex === null) return;

        const plan = loadPlan();
        plan[currentDayIndex].exercises.push(name);
        savePlan(plan);
        closeModal('modal-add-exercise');
        renderPlan();
        showToast('Exercice ajouté !');
    });

    function renderPlan() {
        const container = document.getElementById('plan-container');
        const plan = loadPlan();

        if (plan.length === 0) {
            container.innerHTML = '<div class="empty-state"><p>Aucun programme défini</p><p>Commence par ajouter un jour d\'entraînement !</p></div>';
            return;
        }

        container.innerHTML = plan.map((dayObj, dayIdx) => {
            const exercisesList = dayObj.exercises.map((ex, exIdx) =>
                `<div class="exercise-item">
                    <span class="exercise-name">${escapeHTML(ex)}</span>
                    <button class="btn-danger" data-action="remove-exercise" data-day="${dayIdx}" data-exercise="${exIdx}">&times;</button>
                </div>`
            ).join('');

            return `
                <div class="day-card">
                    <div class="day-card-header">
                        <h3>${escapeHTML(dayObj.day)} — <span>${escapeHTML(dayObj.muscle)}</span></h3>
                        <button class="btn-danger" data-action="remove-day" data-day="${dayIdx}">Supprimer</button>
                    </div>
                    ${exercisesList || '<p style="color:var(--text-muted);font-size:0.85rem;">Aucun exercice</p>'}
                    <button class="add-exercise-btn" data-action="add-exercise" data-day="${dayIdx}">+ Ajouter un exercice</button>
                </div>
            `;
        }).join('');

        container.querySelectorAll('[data-action="add-exercise"]').forEach(btn => {
            btn.addEventListener('click', () => {
                currentDayIndex = parseInt(btn.dataset.day);
                document.getElementById('exercise-name').value = '';
                openModal('modal-add-exercise');
            });
        });

        container.querySelectorAll('[data-action="remove-exercise"]').forEach(btn => {
            btn.addEventListener('click', () => {
                const plan = loadPlan();
                const dayIdx = parseInt(btn.dataset.day);
                const exIdx = parseInt(btn.dataset.exercise);
                plan[dayIdx].exercises.splice(exIdx, 1);
                savePlan(plan);
                renderPlan();
            });
        });

        container.querySelectorAll('[data-action="remove-day"]').forEach(btn => {
            btn.addEventListener('click', () => {
                if (!confirm('Supprimer ce jour ?')) return;
                const plan = loadPlan();
                plan.splice(parseInt(btn.dataset.day), 1);
                savePlan(plan);
                renderPlan();
            });
        });
    }

    // ============================================================
    // LOG MODULE
    // ============================================================
    function initLogView() {
        const dateInput = document.getElementById('log-date');
        if (!dateInput.value) {
            dateInput.value = new Date().toISOString().split('T')[0];
        }

        const daySelect = document.getElementById('log-day-select');
        const plan = loadPlan();

        daySelect.innerHTML = '<option value="">-- Choisir un jour --</option>' +
            plan.map((d, i) => `<option value="${i}">${escapeHTML(d.day)} — ${escapeHTML(d.muscle)}</option>`).join('');

        daySelect.onchange = () => renderLogExercises();
        renderLogExercises();
    }

    function renderLogExercises() {
        const container = document.getElementById('log-exercises-container');
        const saveBtn = document.getElementById('save-log-btn');
        const dayIdx = document.getElementById('log-day-select').value;

        if (dayIdx === '') {
            container.innerHTML = '<div class="empty-state"><p>Sélectionne un jour du programme pour commencer</p></div>';
            saveBtn.style.display = 'none';
            return;
        }

        const plan = loadPlan();
        const dayObj = plan[parseInt(dayIdx)];

        if (!dayObj || dayObj.exercises.length === 0) {
            container.innerHTML = '<div class="empty-state"><p>Aucun exercice pour ce jour</p></div>';
            saveBtn.style.display = 'none';
            return;
        }

        container.innerHTML = dayObj.exercises.map((ex, exIdx) => {
            return `
                <div class="log-exercise-card" data-exercise-idx="${exIdx}">
                    <h4>${escapeHTML(ex)}</h4>
                    <div class="sets-container" data-ex="${exIdx}">
                        ${renderSetRow(exIdx, 1)}
                        ${renderSetRow(exIdx, 2)}
                        ${renderSetRow(exIdx, 3)}
                    </div>
                    <button class="add-set-btn" data-ex="${exIdx}">+ Ajouter une série</button>
                    <div class="notes-group">
                        <textarea placeholder="Notes (ressenti, difficulté...)" data-notes-ex="${exIdx}"></textarea>
                    </div>
                </div>
            `;
        }).join('');

        container.querySelectorAll('.add-set-btn').forEach(btn => {
            btn.addEventListener('click', () => {
                const exIdx = btn.dataset.ex;
                const setsContainer = container.querySelector(`.sets-container[data-ex="${exIdx}"]`);
                const setNum = setsContainer.querySelectorAll('.set-row').length + 1;
                setsContainer.insertAdjacentHTML('beforeend', renderSetRow(exIdx, setNum));
                attachRemoveSetListeners(setsContainer);
            });
        });

        container.querySelectorAll('.sets-container').forEach(sc => attachRemoveSetListeners(sc));

        saveBtn.style.display = 'block';
    }

    function renderSetRow(exIdx, setNum) {
        return `
            <div class="set-row">
                <span class="set-label">Série ${setNum}</span>
                <input type="number" placeholder="Poids (kg)" data-field="weight" min="0" step="0.5">
                <input type="number" placeholder="Reps" data-field="reps" min="0" step="1">
                <button class="remove-set-btn" title="Supprimer">&times;</button>
            </div>
        `;
    }

    function attachRemoveSetListeners(setsContainer) {
        setsContainer.querySelectorAll('.remove-set-btn').forEach(btn => {
            btn.onclick = () => {
                if (setsContainer.querySelectorAll('.set-row').length > 1) {
                    btn.closest('.set-row').remove();
                    // Renumber
                    setsContainer.querySelectorAll('.set-label').forEach((label, i) => {
                        label.textContent = `Série ${i + 1}`;
                    });
                }
            };
        });
    }

    document.getElementById('save-log-btn').addEventListener('click', () => {
        const date = document.getElementById('log-date').value;
        const dayIdx = parseInt(document.getElementById('log-day-select').value);
        const plan = loadPlan();
        const dayObj = plan[dayIdx];

        if (!date || isNaN(dayIdx)) return;

        const exerciseCards = document.querySelectorAll('.log-exercise-card');
        const exercises = [];

        exerciseCards.forEach((card, i) => {
            const exName = dayObj.exercises[i];
            const sets = [];
            card.querySelectorAll('.set-row').forEach(row => {
                const weight = parseFloat(row.querySelector('[data-field="weight"]').value) || 0;
                const reps = parseInt(row.querySelector('[data-field="reps"]').value) || 0;
                if (weight > 0 || reps > 0) {
                    sets.push({ weight, reps });
                }
            });
            const notes = card.querySelector(`[data-notes-ex="${i}"]`).value.trim();

            if (sets.length > 0) {
                exercises.push({ name: exName, sets, notes });
            }
        });

        if (exercises.length === 0) {
            showToast('Remplis au moins un exercice !');
            return;
        }

        const logs = loadLogs();
        logs.push({
            id: Date.now(),
            date,
            dayLabel: `${dayObj.day} — ${dayObj.muscle}`,
            exercises
        });
        logs.sort((a, b) => a.date.localeCompare(b.date));
        saveLogs(logs);

        showToast('Séance enregistrée !');
        // Reset form
        document.getElementById('log-day-select').value = '';
        renderLogExercises();
    });

    // ============================================================
    // PROGRESS MODULE
    // ============================================================
    let weightChart = null;
    let volumeChart = null;
    let repsChart = null;

    function initProgressView() {
        const select = document.getElementById('progress-exercise-select');
        const allExercises = getAllExerciseNames();

        select.innerHTML = '<option value="">-- Choisir un exercice --</option>' +
            allExercises.map(ex => `<option value="${escapeHTML(ex)}">${escapeHTML(ex)}</option>`).join('');

        select.onchange = () => renderProgressCharts();
        document.getElementById('progress-period').onchange = () => renderProgressCharts();
        renderProgressCharts();
    }

    function getAllExerciseNames() {
        const logs = loadLogs();
        const names = new Set();
        logs.forEach(log => log.exercises.forEach(ex => names.add(ex.name)));
        return Array.from(names).sort();
    }

    function renderProgressCharts() {
        const exerciseName = document.getElementById('progress-exercise-select').value;
        const period = parseInt(document.getElementById('progress-period').value);
        const historyDiv = document.getElementById('exercise-history');

        if (!exerciseName) {
            destroyCharts();
            historyDiv.innerHTML = '<div class="empty-state"><p>Sélectionne un exercice pour voir ta progression</p></div>';
            return;
        }

        const logs = loadLogs();
        let entries = [];

        logs.forEach(log => {
            log.exercises.forEach(ex => {
                if (ex.name === exerciseName) {
                    const maxWeight = Math.max(...ex.sets.map(s => s.weight));
                    const totalVolume = ex.sets.reduce((sum, s) => sum + s.weight * s.reps, 0);
                    const totalReps = ex.sets.reduce((sum, s) => sum + s.reps, 0);
                    entries.push({
                        date: log.date,
                        maxWeight,
                        totalVolume,
                        totalReps,
                        sets: ex.sets,
                        notes: ex.notes,
                        seriesCount: ex.sets.length
                    });
                }
            });
        });

        if (entries.length === 0) {
            destroyCharts();
            historyDiv.innerHTML = '<div class="empty-state"><p>Aucune donnée pour cet exercice</p></div>';
            return;
        }

        // Apply period filter
        if (period > 0 && entries.length > period) {
            entries = entries.slice(-period);
        }

        const labels = entries.map(e => formatDate(e.date));
        const weights = entries.map(e => e.maxWeight);
        const volumes = entries.map(e => e.totalVolume);
        const reps = entries.map(e => e.totalReps);

        // Weight chart
        destroyCharts();

        const chartOptions = {
            responsive: true,
            maintainAspectRatio: true,
            plugins: {
                legend: { display: false }
            },
            scales: {
                x: {
                    ticks: { color: '#94a3b8', font: { size: 11 } },
                    grid: { color: 'rgba(71,85,105,0.3)' }
                },
                y: {
                    ticks: { color: '#94a3b8', font: { size: 11 } },
                    grid: { color: 'rgba(71,85,105,0.3)' }
                }
            }
        };

        weightChart = new Chart(document.getElementById('weight-chart'), {
            type: 'line',
            data: {
                labels,
                datasets: [{
                    data: weights,
                    borderColor: '#818cf8',
                    backgroundColor: 'rgba(129,140,248,0.1)',
                    tension: 0.3,
                    fill: true,
                    pointRadius: 4,
                    pointBackgroundColor: '#818cf8'
                }]
            },
            options: chartOptions
        });

        volumeChart = new Chart(document.getElementById('volume-chart'), {
            type: 'bar',
            data: {
                labels,
                datasets: [{
                    data: volumes,
                    backgroundColor: 'rgba(34,197,94,0.6)',
                    borderColor: '#22c55e',
                    borderWidth: 1,
                    borderRadius: 4
                }]
            },
            options: chartOptions
        });

        repsChart = new Chart(document.getElementById('reps-chart'), {
            type: 'line',
            data: {
                labels,
                datasets: [{
                    data: reps,
                    borderColor: '#f59e0b',
                    backgroundColor: 'rgba(245,158,11,0.1)',
                    tension: 0.3,
                    fill: true,
                    pointRadius: 4,
                    pointBackgroundColor: '#f59e0b'
                }]
            },
            options: chartOptions
        });

        // History
        historyDiv.innerHTML = entries.slice().reverse().map(e => {
            const setsStr = e.sets.map((s, i) => `Série ${i + 1}: ${s.weight}kg × ${s.reps} reps`).join(' | ');
            return `
                <div class="history-entry">
                    <div class="history-date">${formatDate(e.date)}</div>
                    <div class="history-sets">${escapeHTML(setsStr)}</div>
                    <div class="history-volume">Volume: ${e.totalVolume.toLocaleString('fr-FR')} kg</div>
                    ${e.notes ? `<div class="history-notes">"${escapeHTML(e.notes)}"</div>` : ''}
                </div>
            `;
        }).join('');
    }

    function destroyCharts() {
        if (weightChart) { weightChart.destroy(); weightChart = null; }
        if (volumeChart) { volumeChart.destroy(); volumeChart = null; }
        if (repsChart) { repsChart.destroy(); repsChart = null; }
    }

    // ============================================================
    // RECORDS MODULE
    // ============================================================
    function renderRecords() {
        const container = document.getElementById('records-container');
        const logs = loadLogs();

        if (logs.length === 0) {
            container.innerHTML = '<div class="empty-state"><p>Aucun entraînement enregistré</p><p>Enregistre ta première séance pour voir tes records !</p></div>';
            return;
        }

        // Group data by exercise
        const exerciseData = {};
        logs.forEach(log => {
            log.exercises.forEach(ex => {
                if (!exerciseData[ex.name]) {
                    exerciseData[ex.name] = [];
                }
                const maxWeight = Math.max(...ex.sets.map(s => s.weight));
                const maxReps = Math.max(...ex.sets.map(s => s.reps));
                const totalVolume = ex.sets.reduce((sum, s) => sum + s.weight * s.reps, 0);
                exerciseData[ex.name].push({
                    date: log.date,
                    maxWeight,
                    maxReps,
                    totalVolume,
                    sets: ex.sets
                });
            });
        });

        const exerciseNames = Object.keys(exerciseData).sort();

        container.innerHTML = exerciseNames.map(name => {
            const entries = exerciseData[name];
            const bestWeight = entries.reduce((best, e) => e.maxWeight > best.maxWeight ? e : best, entries[0]);
            const bestReps = entries.reduce((best, e) => e.maxReps > best.maxReps ? e : best, entries[0]);
            const bestVolume = entries.reduce((best, e) => e.totalVolume > best.totalVolume ? e : best, entries[0]);

            // Trend calculation (last 3 entries)
            let trendHTML = '';
            if (entries.length >= 2) {
                const recent = entries.slice(-3);
                const first = recent[0].maxWeight;
                const last = recent[recent.length - 1].maxWeight;
                const diff = last - first;
                if (diff > 0) {
                    trendHTML = `<span class="trend-indicator trend-up">+${diff.toFixed(1)}kg</span>`;
                } else if (diff < 0) {
                    trendHTML = `<span class="trend-indicator trend-down">${diff.toFixed(1)}kg</span>`;
                } else {
                    trendHTML = `<span class="trend-indicator trend-flat">=</span>`;
                }
            }

            return `
                <div class="record-card">
                    <h4>${escapeHTML(name)} ${trendHTML}</h4>
                    <div class="record-item">
                        <span class="record-label">Meilleur poids</span>
                        <span>
                            <span class="record-value">${bestWeight.maxWeight} kg</span>
                            <span class="record-date">(${formatDate(bestWeight.date)})</span>
                        </span>
                    </div>
                    <div class="record-item">
                        <span class="record-label">Meilleures reps (1 série)</span>
                        <span>
                            <span class="record-value">${bestReps.maxReps} reps</span>
                            <span class="record-date">(${formatDate(bestReps.date)})</span>
                        </span>
                    </div>
                    <div class="record-item">
                        <span class="record-label">Meilleur volume (séance)</span>
                        <span>
                            <span class="record-value">${bestVolume.totalVolume.toLocaleString('fr-FR')} kg</span>
                            <span class="record-date">(${formatDate(bestVolume.date)})</span>
                        </span>
                    </div>
                    <div class="record-item">
                        <span class="record-label">Séances enregistrées</span>
                        <span class="record-value">${entries.length}</span>
                    </div>
                </div>
            `;
        }).join('');
    }

    // ============================================================
    // DASHBOARD MODULE
    // ============================================================
    let dashboardChart = null;

    function renderDashboard() {
        const logs = loadLogs();

        // Stats
        document.getElementById('total-sessions').textContent = logs.length;

        let totalVolume = 0;
        const exerciseNames = new Set();
        logs.forEach(log => {
            log.exercises.forEach(ex => {
                exerciseNames.add(ex.name);
                ex.sets.forEach(s => {
                    totalVolume += s.weight * s.reps;
                });
            });
        });

        document.getElementById('total-volume').textContent = totalVolume.toLocaleString('fr-FR');
        document.getElementById('total-exercises').textContent = exerciseNames.size;

        // Count records (best weight per exercise)
        const bestWeights = {};
        logs.forEach(log => {
            log.exercises.forEach(ex => {
                const maxW = Math.max(...ex.sets.map(s => s.weight));
                if (!bestWeights[ex.name] || maxW > bestWeights[ex.name]) {
                    bestWeights[ex.name] = maxW;
                }
            });
        });
        document.getElementById('total-records').textContent = Object.keys(bestWeights).length;

        // Recent sessions
        const recentDiv = document.getElementById('recent-sessions');
        if (logs.length === 0) {
            recentDiv.innerHTML = '<div class="empty-state"><p>Aucune séance enregistrée</p></div>';
        } else {
            const recent = logs.slice(-5).reverse();
            recentDiv.innerHTML = recent.map(log => {
                const exNames = log.exercises.map(e => e.name).join(', ');
                const volume = log.exercises.reduce((sum, ex) =>
                    sum + ex.sets.reduce((s, set) => s + set.weight * set.reps, 0), 0);
                return `
                    <div class="session-card">
                        <div class="session-header">
                            <span class="session-date">${formatDate(log.date)}</span>
                            <span class="session-day">${escapeHTML(log.dayLabel)}</span>
                        </div>
                        <div class="session-exercises">${escapeHTML(exNames)}</div>
                        <div class="session-volume">Volume: ${volume.toLocaleString('fr-FR')} kg</div>
                    </div>
                `;
            }).join('');
        }

        // Dashboard chart - volume over time
        if (dashboardChart) {
            dashboardChart.destroy();
            dashboardChart = null;
        }

        if (logs.length > 0) {
            const last12 = logs.slice(-12);
            const labels = last12.map(l => formatDate(l.date));
            const volumes = last12.map(log =>
                log.exercises.reduce((sum, ex) =>
                    sum + ex.sets.reduce((s, set) => s + set.weight * set.reps, 0), 0)
            );

            dashboardChart = new Chart(document.getElementById('dashboard-chart'), {
                type: 'bar',
                data: {
                    labels,
                    datasets: [{
                        label: 'Volume (kg)',
                        data: volumes,
                        backgroundColor: 'rgba(129,140,248,0.6)',
                        borderColor: '#818cf8',
                        borderWidth: 1,
                        borderRadius: 4
                    }]
                },
                options: {
                    responsive: true,
                    plugins: {
                        legend: { display: false }
                    },
                    scales: {
                        x: {
                            ticks: { color: '#94a3b8', font: { size: 10 } },
                            grid: { color: 'rgba(71,85,105,0.3)' }
                        },
                        y: {
                            ticks: { color: '#94a3b8', font: { size: 11 } },
                            grid: { color: 'rgba(71,85,105,0.3)' }
                        }
                    }
                }
            });
        }
    }

    // ============================================================
    // UTILS
    // ============================================================
    function formatDate(dateStr) {
        const d = new Date(dateStr + 'T00:00:00');
        return d.toLocaleDateString('fr-FR', { day: 'numeric', month: 'short', year: 'numeric' });
    }

    function escapeHTML(str) {
        const div = document.createElement('div');
        div.textContent = str;
        return div.innerHTML;
    }

    // ============================================================
    // INIT
    // ============================================================
    renderDashboard();
})();
