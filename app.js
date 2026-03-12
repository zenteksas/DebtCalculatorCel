// app.js

const app = {
    debts: [],
    income: 0,
    scheduledPayments: {},

    init() {
        this.loadData();
        this.renderDashboard();
        this.updateHealthIndicator();
    },

    loadData() {
        const d = localStorage.getItem('debts');
        if (d) this.debts = JSON.parse(d);
        
        const i = localStorage.getItem('income');
        if (i) this.income = parseFloat(i);
        
        const sp = localStorage.getItem('scheduledPayments');
        if (sp) this.scheduledPayments = JSON.parse(sp);
    },

    saveData() {
        localStorage.setItem('debts', JSON.stringify(this.debts));
        localStorage.setItem('income', this.income);
        localStorage.setItem('scheduledPayments', JSON.stringify(this.scheduledPayments));
    },

    // --- Navigation ---
    switchView(viewId, btn) {
        document.querySelectorAll('.view').forEach(v => v.classList.remove('active-view'));
        document.getElementById(viewId).classList.add('active-view');
        
        document.querySelectorAll('.nav-item').forEach(b => b.classList.remove('active'));
        if (btn) btn.classList.add('active');
        
        if (viewId === 'view-dashboard') this.renderDashboard();
    },

    // --- UI Modals ---
    showAddForm(debtId = null) {
        document.getElementById('modal-overlay').classList.remove('hidden');
        document.getElementById('advanced-fields').classList.add('hidden');
        document.getElementById('adv-icon').classList.replace('fa-chevron-up', 'fa-chevron-down');
        
        if (debtId !== null) {
            const d = this.debts.find(x => x.id === debtId);
            if (d) {
                document.getElementById('modal-title').innerText = "Editar Deuda";
                document.getElementById('form-id').value = d.id;
                document.getElementById('form-nombre').value = d.nombre;
                document.getElementById('form-monto').value = d.monto;
                document.getElementById('form-ea').value = d.ea * 100; // Mostrar porcentaje humano
                document.getElementById('form-cuotas').value = d.cuotas;
                document.getElementById('form-minima').value = d.cuotaMinima;
                
                document.getElementById('form-manejo').value = d.cuotaManejo || 0;
                document.getElementById('form-seguros').value = d.seguros || 0;
                document.getElementById('form-adicional').value = d.abonoAdicional || 0;
                
                document.getElementById('btn-delete-debt').classList.remove('hidden');
            }
        } else {
            document.getElementById('modal-title').innerText = "Agregar Deuda";
            document.getElementById('form-id').value = "";
            document.getElementById('form-nombre').value = "";
            document.getElementById('form-monto').value = "";
            document.getElementById('form-ea').value = "";
            document.getElementById('form-cuotas').value = "";
            document.getElementById('form-minima').value = "";
            document.getElementById('form-manejo').value = "0";
            document.getElementById('form-seguros').value = "0";
            document.getElementById('form-adicional').value = "0";
            
            document.getElementById('btn-delete-debt').classList.add('hidden');
        }
    },

    hideModal() {
        document.getElementById('modal-overlay').classList.add('hidden');
    },

    toggleAdvancedForm() {
        const adv = document.getElementById('advanced-fields');
        const icon = document.getElementById('adv-icon');
        if (adv.classList.contains('hidden')) {
            adv.classList.remove('hidden');
            icon.classList.replace('fa-chevron-down', 'fa-chevron-up');
        } else {
            adv.classList.add('hidden');
            icon.classList.replace('fa-chevron-up', 'fa-chevron-down');
        }
    },

    // --- CRUD Debts ---
    saveDebt() {
        const id = document.getElementById('form-id').value;
        const nombre = document.getElementById('form-nombre').value;
        const monto = parseFloat(document.getElementById('form-monto').value);
        const ea = parseFloat(document.getElementById('form-ea').value) / 100.0;
        const cuotas = parseInt(document.getElementById('form-cuotas').value);
        const cuotaMinima = parseFloat(document.getElementById('form-minima').value);
        const cuotaManejo = parseFloat(document.getElementById('form-manejo').value) || 0;
        const seguros = parseFloat(document.getElementById('form-seguros').value) || 0;
        const abonoAdicional = parseFloat(document.getElementById('form-adicional').value) || 0;

        if (!nombre || isNaN(monto) || isNaN(ea) || isNaN(cuotaMinima)) {
            alert("Por favor llena los campos obligatorios (*)");
            return;
        }

        const newDebt = {
            id: id || Date.now().toString(),
            nombre, monto, ea, cuotas, cuotaMinima, cuotaManejo, seguros, abonoAdicional
        };

        if (id) {
            const idx = this.debts.findIndex(d => d.id === id);
            if (idx !== -1) this.debts[idx] = newDebt;
        } else {
            this.debts.push(newDebt);
        }

        this.saveData();
        this.hideModal();
        this.renderDashboard();
        this.updateHealthIndicator();
    },

    deleteCurrentDebt() {
        const id = document.getElementById('form-id').value;
        if(id && confirm("¿Estás seguro de eliminar esta deuda?")) {
            this.debts = this.debts.filter(d => d.id !== id);
            this.saveData();
            this.hideModal();
            this.renderDashboard();
            this.updateHealthIndicator();
        }
    },

    // --- Dashboard ---
    renderDashboard() {
        const container = document.getElementById('debts-container');
        container.innerHTML = "";
        
        let totalMonto = 0;
        let totalCuota = 0;

        if (this.debts.length === 0) {
            container.innerHTML = `
                <div class="empty-state">
                    <i class="fas fa-money-check-alt"></i>
                    <p>No tienes deudas registradas.</p>
                </div>
            `;
        }

        this.debts.forEach(d => {
            totalMonto += d.monto;
            totalCuota += d.cuotaMinima;

            const card = document.createElement('div');
            card.className = "debt-card";
            card.onclick = () => this.showAddForm(d.id);
            card.innerHTML = `
                <div class="debt-header">
                    <span class="debt-name">${d.nombre}</span>
                    <span class="text-primary"><i class="fas fa-chevron-right"></i></span>
                </div>
                <div class="debt-meta">
                    <div>
                        <span class="label">Monto Adeudado</span>
                        <span class="val">$${d.monto.toLocaleString('es-CO')}</span>
                    </div>
                    <div>
                        <span class="label">Cuota Mín.</span>
                        <span class="val">$${d.cuotaMinima.toLocaleString('es-CO')}</span>
                    </div>
                    <div class="text-right">
                        <span class="label">Tasa E.A</span>
                        <span class="val">${(d.ea*100).toFixed(1)}%</span>
                    </div>
                </div>
            `;
            container.appendChild(card);
        });

        document.getElementById('summary-total-debt').innerText = `$${totalMonto.toLocaleString('es-CO')}`;
        document.getElementById('summary-total-fee').innerText = `$${totalCuota.toLocaleString('es-CO')}`;
    },

    // --- Health Indicator ---
    showHealthModal() {
        document.getElementById('modal-health').classList.remove('hidden');
        document.getElementById('form-ingreso').value = this.income || "";
    },
    hideHealthModal() {
        document.getElementById('modal-health').classList.add('hidden');
    },
    saveIncome() {
        const inc = parseFloat(document.getElementById('form-ingreso').value);
        if(!isNaN(inc)) {
            this.income = inc;
            this.saveData();
            this.updateHealthIndicator();
            this.hideHealthModal();
        }
    },
    updateHealthIndicator() {
        const btn = document.getElementById('btn-health-indicator');
        const txt = document.getElementById('health-percentage');
        
        btn.onclick = () => this.showHealthModal();

        if (this.income <= 0 || this.debts.length === 0) {
            btn.className = "health-indicator unknown";
            txt.innerText = "Info...";
            return;
        }

        const totalCuota = this.debts.reduce((sum, d) => sum + d.cuotaMinima, 0);
        const ratioText = document.getElementById('health-status-text');
        
        if (this.income > 0) {
            const ratio = (totalCuota / this.income) * 100;
            txt.innerText = `${ratio.toFixed(1)}%`;
            
            if (ratio <= 30) {
                btn.className = "health-indicator success";
                if(ratioText) ratioText.innerText = "¡Saludable!";
            } else if (ratio <= 50) {
                btn.className = "health-indicator warning";
                if(ratioText) ratioText.innerText = "¡Precaución!";
            } else {
                btn.className = "health-indicator danger";
                if(ratioText) ratioText.innerText = "¡Peligro!";
            }
        }
    },

    // --- Strategy Methods ---
    runStrategy() {
        if(this.debts.length === 0) { alert("Agrega deudas primero"); return; }
        
        const extraMonthly = parseFloat(document.getElementById('strategy-extra-monthly').value) || 0;
        const sType = document.getElementById('strategy-selector').value;
        const descMap = {
            "snowball": "Bola de Nieve: Ataca primero las deudas más pequeñas. Victorias psicológicas rápidas y liberación temprana de cuotas.",
            "cashflow": "Flujo de Caja (CFI): Ataca las deudas que te asfixian mes a mes (Salgo/Cuota). Recuperas liquidez rapidísimo.",
            "avalanche": "Avalancha: Ataca las tasas E.A más altas. Quizá no veas victorias pronto, pero salvarás muchísimo dinero en intereses."
        };
        document.getElementById('strategy-desc').innerText = descMap[sType];

        const res = DebtCalculator.analyzeSnowball(this.debts, extraMonthly, sType, this.scheduledPayments);
        
        const resContainer = document.getElementById('strategy-results');
        const timeline = document.getElementById('strategy-timeline');
        
        resContainer.classList.remove('hidden');
        document.getElementById('res-time').innerText = `¡Grito de Libertad en ${res.meses_totales} Meses!`;
        
        timeline.innerHTML = "";
        res.notas.forEach(n => {
            const el = document.createElement('div');
            el.className = `timeline-item ${n.type}`;
            el.innerText = n.text;
            timeline.appendChild(el);
        });
    },

    addScheduledPayment() {
        const m = parseInt(document.getElementById('sp-month').value);
        const v = parseFloat(document.getElementById('sp-amount').value);
        if (m > 0 && v > 0) {
            this.scheduledPayments[m] = v;
            this.saveData();
            this.renderScheduledPayments();
            document.getElementById('sp-month').value = "";
            document.getElementById('sp-amount').value = "";
            this.runStrategy();
        }
    },
    renderScheduledPayments() {
        const list = document.getElementById('scheduled-payments-list');
        list.innerHTML = "";
        for (let m in this.scheduledPayments) {
            const badge = document.createElement('span');
            badge.className = "badg text-muted";
            badge.innerText = `Mes ${m}: $${this.scheduledPayments[m].toLocaleString('es-CO')}`;
            // allow double click to remove
            badge.ondblclick = () => { delete this.scheduledPayments[m]; this.saveData(); this.renderScheduledPayments(); this.runStrategy(); };
            list.appendChild(badge);
        }
    },

    // --- Consolidation Simulator ---
    runConsolidationSim() {
        if(this.debts.length === 0) { alert("Agrega deudas primero"); return; }
        
        const tasa = parseFloat(document.getElementById('sim-rate').value) / 100.0;
        const plazo = parseInt(document.getElementById('sim-term').value);
        const seg = parseFloat(document.getElementById('sim-ins').value) || 0;

        const res = DebtCalculator.simulateConsolidation(this.debts, tasa, 0, seg, plazo);
        const cont = document.getElementById('sim-results');
        cont.classList.remove('hidden');

        if (!res.valido) {
            document.getElementById('sim-verdict').innerHTML = `<span class="text-danger">${res.error}</span>`;
            document.getElementById('sim-curr-fee').innerText = "--";
            document.getElementById('sim-new-fee').innerText = "--";
            return;
        }

        document.getElementById('sim-verdict').innerText = res.analisis.veredicto;
        document.getElementById('sim-curr-fee').innerText = `$${res.statu_quo.cuota_mensual.toLocaleString('es-CO', {maximumFractionDigits:0})}`;
        document.getElementById('sim-new-fee').innerText = `$${res.nueva_oferta.cuota_mensual.toLocaleString('es-CO', {maximumFractionDigits:0})}`;

        const details = document.getElementById('sim-details');
        const ahorro_mensual = res.analisis.ahorro_mensual;
        const ahorro_cap = res.analisis.ahorro_total_dinero;

        details.innerHTML = `
            <p>Efecto en Liquidez: <span class="${ahorro_mensual>0?'text-success':'text-danger'}">$${ahorro_mensual.toLocaleString('es-CO', {maximumFractionDigits:0})} /mes</span></p>
            <p>Efecto en Intereses (Largo Plazo): <span class="${ahorro_cap>0?'text-success':'text-danger'}">$${ahorro_cap.toLocaleString('es-CO', {maximumFractionDigits:0})}</span></p>
            <p class="mt-10 opacity-70">Costo crediticio real: <br/> Actual $${res.statu_quo.intereses_y_gastos.toLocaleString('es-CO', {maximumFractionDigits:0})} vs Oferta $${res.nueva_oferta.intereses_y_gastos.toLocaleString('es-CO', {maximumFractionDigits:0})}</p>
        `;
    }
};

window.onload = () => {
    app.init();
    app.renderScheduledPayments();
    
    // Auto-update strategy description
    document.getElementById('strategy-selector').addEventListener('change', () => app.runStrategy());
};
