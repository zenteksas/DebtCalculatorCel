// calculator.js
// Ported from calculator.py

class DebtCalculator {
    static eaToEm(ea) {
        if (ea >= 1.0) ea = ea / 100.0;
        return Math.pow(1 + ea, 1.0/12.0) - 1;
    }

    static emulateEmToEa(em) {
        return Math.pow(1 + em, 12) - 1;
    }

    static projectDebt(montoInicial, ea, cuotaMinima, cuotaManejo=0, seguros=0, abonoAdicional=0) {
        const em = this.eaToEm(ea);
        let monto = montoInicial;
        let meses = 0;
        let interesesTotales = 0;
        let otrosGastosTotales = 0;
        let pagoMensual = cuotaMinima + abonoAdicional;
        
        let historial = [];
        
        if (pagoMensual <= 0) return { es_pagable: false };

        // Prevenir infinite loop hard limit
        while (monto > 0 && meses < 1200) {
            let interesMes = monto * em;
            let gastosFijosMes = cuotaManejo + seguros;

            if (pagoMensual <= (interesMes + gastosFijosMes)) {
                return { es_pagable: false };
            }

            let abonoCapital = pagoMensual - interesMes - gastosFijosMes;

            if (monto <= abonoCapital) {
                 // Último mes
                 let cuotaPagada = monto + interesMes + gastosFijosMes;
                 interesesTotales += interesMes;
                 otrosGastosTotales += gastosFijosMes;
                 meses += 1;
                 monto = 0;
                 historial.push({ mes: meses, pago: cuotaPagada, cap: monto });
            } else {
                 interesesTotales += interesMes;
                 otrosGastosTotales += gastosFijosMes;
                 monto -= abonoCapital;
                 meses += 1;
            }
        }

        if (meses >= 1200) return { es_pagable: false };

        const totalPagado = montoInicial + interesesTotales + otrosGastosTotales;

        return {
            es_pagable: true,
            meses: meses,
            intereses_totales: interesesTotales,
            otros_gastos_totales: otrosGastosTotales,
            total_pagado_final: totalPagado
        };
    }

    static analyzeSnowball(debtsRaw, extraSnowball, strategy = "snowball", pagosExtra = {}) {
        let debts = [];
        // Filtering and formatting payables
        for (let d of debtsRaw) {
            let res = this.projectDebt(d.monto, d.ea, d.cuotaMinima, d.cuotaManejo || 0, d.seguros || 0, 0);
            if (res.es_pagable) {
                debts.push({
                    id: d.id,
                    nombre: d.nombre,
                    monto: d.monto,
                    ea: d.ea,
                    cuota_minima: d.cuotaMinima,
                    cuota_manejo: d.cuotaManejo || 0,
                    seguros: d.seguros || 0,
                    meses_faltantes: res.meses,
                    activa: true
                });
            }
        }

        // Sorting
        if (strategy === "avalanche") {
            debts.sort((a,b) => b.ea - a.ea); // Mayor interés primero
        } else if (strategy === "cashflow") {
            debts.sort((a,b) => (a.monto / a.cuota_minima) - (b.monto / b.cuota_minima)); // Menor índice primero
        } else {
            debts.sort((a,b) => a.monto - b.monto); // Menor monto primero
        }

        let mesGlobal = 0;
        let flujoExtra = parseFloat(extraSnowball) || 0;
        let historialGlobal = [];

        while (debts.some(d => d.activa) && mesGlobal < 1200) {
            mesGlobal += 1;
            let cuotasLiberadasEsteMes = 0;

            // 1. Aplicar interés y pagar minimos a TODAS
            for (let d of debts) {
                if (!d.activa) continue;
                
                let em = this.eaToEm(d.ea);
                let interesMes = d.monto * em;
                let gastos = d.cuota_manejo + d.seguros;
                let pagoBase = d.cuota_minima;
                
                let abonoCap = pagoBase - interesMes - gastos;
                if (abonoCap > 0) d.monto -= abonoCap;
                
                if (d.monto <= 0) {
                    d.monto = 0;
                    d.activa = false;
                    cuotasLiberadasEsteMes += d.cuota_minima;
                    historialGlobal.push({ type: 'success', text: `Mes ${mesGlobal}: ¡Deuda '${d.nombre}' saldada! Se libera cuota $${pagoBase.toLocaleString('es-CO')}`});
                }
            }

            // 2. Extraordinarios 
            let flujoExtraMesActual = flujoExtra;
            if (pagosExtra[mesGlobal]) {
                let abonoEsporadico = pagosExtra[mesGlobal];
                flujoExtraMesActual += abonoEsporadico;
                historialGlobal.push({ type: 'info', text: `Mes ${mesGlobal}: 💰 Abono Extra Programado $${abonoEsporadico.toLocaleString('es-CO')} inyectado!`});
            }

            // 3. Bola de nieve al targt prioritario
            if (flujoExtraMesActual > 0) {
                let activas = debts.filter(d => d.activa);
                if (activas.length > 0) {
                    let target = activas[0];
                    if (target.monto > 0) {
                        let aplicar = Math.min(target.monto, flujoExtraMesActual);
                        target.monto -= aplicar;
                        if (target.monto <= 0) {
                            target.activa = false;
                            cuotasLiberadasEsteMes += target.cuota_minima;
                            historialGlobal.push({ type: 'warning', text: `Mes ${mesGlobal}: ¡'${target.nombre}' fue liquidada por la Bola de Nieve! Apuntando al siguiente objetivo.`});
                        }
                    }
                }
            }

            // 4. Cascada
            flujoExtra += cuotasLiberadasEsteMes;
        }

        return {
            meses_totales: mesGlobal,
            notas: historialGlobal
        };
    }

    static simulateConsolidation(debtsRaw, nuevaEa, nuevoManejo, nuevosSeguros, plazoMeses) {
        if (!debtsRaw || debtsRaw.length === 0) return { valido: false, error: "No hay deudas" };

        let totalMontoActual = 0;
        let totalCuotaActual = 0;
        let totalInteresActual = 0;
        let peorMes = 0;

        for (let d of debtsRaw) {
            let res = this.projectDebt(d.monto, d.ea, d.cuotaMinima, d.cuotaManejo, d.seguros, 0);
            if (!res.es_pagable) return { valido: false, error: `La deuda ${d.nombre} no es pagable con su cuota actual.`};
            
            totalMontoActual += d.monto;
            totalCuotaActual += d.cuotaMinima;
            totalInteresActual += res.intereses_totales + res.otros_gastos_totales;
            if (res.meses > peorMes) peorMes = res.meses;
        }

        // Nueva Oferta
        let em = this.eaToEm(nuevaEa);
        let cuotaPura = 0;
        if (em === 0) {
            cuotaPura = totalMontoActual / plazoMeses;
        } else {
            cuotaPura = totalMontoActual * em / (1 - Math.pow(1 + em, -plazoMeses));
        }

        let nuevaCuotaTotal = cuotaPura + nuevoManejo + nuevosSeguros;
        let resNuevo = this.projectDebt(totalMontoActual, nuevaEa, nuevaCuotaTotal, nuevoManejo, nuevosSeguros, 0);
        
        if (!resNuevo.es_pagable) return { valido: false, error: "El nuevo crédito planteado no se puede pagar." };

        let interesNuevoTotal = resNuevo.intereses_totales + resNuevo.otros_gastos_totales;
        
        let ahorroMensual = totalCuotaActual - nuevaCuotaTotal;
        let ahorroTotal = totalInteresActual - interesNuevoTotal;

        let veredicto = "";
        if (ahorroTotal > 0 && ahorroMensual > 0) {
            veredicto = "✅ ¡ACEPTA! Ganarás liquidez mensual y ahorrarás dinero en intereses a largo plazo.";
        } else if (ahorroTotal > 0 && ahorroMensual <= 0) {
            veredicto = "⚠️ Ahorras dinero en intereses a largo plazo, PERO perderás liquidez mes a mes (tu cuota sube).";
        } else if (ahorroTotal <= 0 && ahorroMensual > 0) {
            veredicto = "⚠️ Es una trampa de liquidez: Tendrás dinero extra este mes, pero terminarás regalando mucho dinero al banco al final.";
        } else {
            veredicto = "❌ ¡RECHAZA! Es un pésimo negocio. Pierdes dinero mensual y regalarás más en intereses.";
        }

        return {
            valido: true,
            statu_quo: { cuota_mensual: totalCuotaActual, intereses_y_gastos: totalInteresActual },
            nueva_oferta: { cuota_mensual: nuevaCuotaTotal, intereses_y_gastos: interesNuevoTotal },
            analisis: { ahorro_mensual: ahorroMensual, ahorro_total_dinero: ahorroTotal, veredicto: veredicto }
        }
    }
}
