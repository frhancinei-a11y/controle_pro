document.addEventListener('DOMContentLoaded', () => {

    //
    // --- SELETORES DE ELEMENTOS DOM ---
    //
    const tabs = {
        dashboard: document.getElementById('dashboard'),
        inserir: document.getElementById('inserir-proposta'),
        consultar: document.getElementById('consultar'),
        cobranca: document.getElementById('lista-cobranca')
    };

    const navButtons = {
        dashboard: document.getElementById('btnDashboard'),
        inserir: document.getElementById('btnInserir'),
        consultar: document.getElementById('btnConsultar'),
        cobranca: document.getElementById('btnCobranca')
    };

    const form = document.getElementById('form-proposta');
    const numPedidoInput = document.getElementById('numPedido');
    const faturamentoGroup = document.getElementById('faturamento-group');
    const valorInput = document.getElementById('valor');
    const propostasTableBody = document.querySelector('#propostas-table tbody');
    const searchInput = document.getElementById('searchInput');
    const statusFilter = document.getElementById('statusFilter');
    const exportBtn = document.getElementById('export-btn');
    const cobrancaTableBody = document.querySelector('#cobranca-table tbody');
    const btnGerarEmail = document.getElementById('btnGerarEmail');
    const emailPreview = document.getElementById('email-preview');
    const emailContent = document.getElementById('email-content');

    //
    // --- BANCO DE DADOS LOCAL E ESTADO DA APLICAÇÃO ---
    //
    let propostas = JSON.parse(localStorage.getItem('propostas_db')) || [];
    let editIndex = null; // Controla se estamos editando ou criando uma proposta
    let charts = {}; // Objeto para armazenar instâncias dos gráficos

    //
    // --- FUNÇÕES DE FORMATAÇÃO E UTILIDADES ---
    //
    const formatCurrency = (value) => {
        if (typeof value !== 'number') return 'R$ 0,00';
        return value.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
    };
    
    // Converte string de moeda (ex: '1.234,56') para número
    const parseCurrency = (str) => {
        if (!str) return 0;
        return parseFloat(str.replace(/\./g, '').replace(',', '.'));
    };

    // Aplica máscara de moeda no campo valor
    valorInput.addEventListener('input', (e) => {
        let value = e.target.value.replace(/\D/g, '');
        value = (parseInt(value, 10) / 100).toLocaleString('pt-BR', { minimumFractionDigits: 2 });
        if (value === 'NaN') value = '';
        e.target.value = value;
    });


    //
    // --- LÓGICA DE NAVEGAÇÃO ENTRE ABAS ---
    //
    const switchTab = (tabName) => {
        Object.values(tabs).forEach(tab => tab.classList.remove('active'));
        Object.values(navButtons).forEach(btn => btn.classList.remove('active'));
        tabs[tabName].classList.add('active');
        navButtons[tabName].classList.add('active');
    };

    navButtons.dashboard.addEventListener('click', () => switchTab('dashboard'));
    navButtons.inserir.addEventListener('click', () => {
        editIndex = null; // Garante que o form esteja em modo de inserção
        form.reset();
        faturamentoGroup.style.display = 'none';
        document.querySelector('#form-proposta button[type="submit"]').textContent = 'Salvar Proposta';
        switchTab('inserir');
    });
    navButtons.consultar.addEventListener('click', () => switchTab('consultar'));
    navButtons.cobranca.addEventListener('click', () => {
        renderCobrancaTable();
        switchTab('cobranca');
    });

    //
    // --- LÓGICA DO FORMULÁRIO ---
    //

    // Exibe/oculta o campo de faturamento com base no preenchimento do Nº Pedido
    numPedidoInput.addEventListener('input', () => {
        if (numPedidoInput.value.trim() !== '') {
            faturamentoGroup.style.display = 'block';
        } else {
            faturamentoGroup.style.display = 'none';
            document.getElementById('faturamento').value = ''; // Limpa o valor se o campo for ocultado
        }
    });

    // Salvar ou Atualizar Proposta
    form.addEventListener('submit', (e) => {
        e.preventDefault();

        const proposta = {
            numProposta: document.getElementById('numProposta').value.trim(),
            solicitante: document.getElementById('solicitante').value.trim(),
            descritivo: document.getElementById('descritivo').value.trim(),
            aplicacao: document.getElementById('aplicacao').value,
            dataEnvio: document.getElementById('dataEnvio').value,
            status: document.getElementById('status').value,
            colocacaoPedido: document.getElementById('colocacaoPedido').value,
            numPedido: document.getElementById('numPedido').value.trim(),
            faturamento: document.getElementById('faturamento').value,
            valor: parseCurrency(valorInput.value),
            observacao: document.getElementById('observacao').value.trim(),
            id: editIndex !== null ? propostas[editIndex].id : Date.now()
        };

        if (editIndex !== null) {
            propostas[editIndex] = proposta; // Atualiza
        } else {
            propostas.push(proposta); // Adiciona nova
        }

        localStorage.setItem('propostas_db', JSON.stringify(propostas));
        alert(editIndex !== null ? 'Proposta atualizada com sucesso!' : 'Proposta salva com sucesso!');
        
        form.reset();
        editIndex = null;
        document.querySelector('#form-proposta button[type="submit"]').textContent = 'Salvar Proposta';
        faturamentoGroup.style.display = 'none';
        
        runAllUpdates();
        switchTab('consultar');
    });

    //
    // --- RENDERIZAÇÃO E LÓGICA DA TABELA DE CONSULTA ---
    //
    const renderPropostasTable = () => {
        propostasTableBody.innerHTML = '';
        const searchTerm = searchInput.value.toLowerCase();
        const statusTerm = statusFilter.value;

        const filteredPropostas = propostas.filter(p => {
            const matchesSearch = p.numProposta.toLowerCase().includes(searchTerm) ||
                                  p.solicitante.toLowerCase().includes(searchTerm) ||
                                  p.descritivo.toLowerCase().includes(searchTerm);
            const matchesStatus = statusTerm ? p.status === statusTerm : true;
            return matchesSearch && matchesStatus;
        });

        if (filteredPropostas.length === 0) {
            propostasTableBody.innerHTML = '<tr><td colspan="11" style="text-align:center;">Nenhuma proposta encontrada.</td></tr>';
            return;
        }

        filteredPropostas.forEach((p, index) => {
            const originalIndex = propostas.findIndex(prop => prop.id === p.id);
            const row = document.createElement('tr');
            
            // Adiciona um badge de status com cor
            const statusClass = `status-${p.status.toLowerCase().replace(/ /g, '-').replace('í', 'i')}`;

            row.innerHTML = `
                <td>${p.numProposta}</td>
                <td>${p.descritivo || '-'}</td>
                <td>${p.solicitante}</td>
                <td>${p.aplicacao}</td>
                <td>${new Date(p.dataEnvio + 'T00:00:00').toLocaleDateString('pt-BR')}</td>
                <td><span class="status-badge ${statusClass}">${p.status}</span></td>
                <td>${p.colocacaoPedido}</td>
                <td>${p.numPedido || '-'}</td>
                <td>${p.faturamento || '-'}</td>
                <td>${formatCurrency(p.valor)}</td>
                <td>
                    <button class="action-btn edit-btn" data-index="${originalIndex}" title="Editar">&#9998;</button>
                    <button class="action-btn delete-btn" data-index="${originalIndex}" title="Excluir">&#128465;</button>
                </td>
            `;
            propostasTableBody.appendChild(row);
        });
    };

    // Ações de editar e excluir na tabela
    propostasTableBody.addEventListener('click', (e) => {
        if (e.target.classList.contains('edit-btn')) {
            editIndex = parseInt(e.target.dataset.index, 10);
            const proposta = propostas[editIndex];
            
            document.getElementById('numProposta').value = proposta.numProposta;
            document.getElementById('solicitante').value = proposta.solicitante;
            document.getElementById('descritivo').value = proposta.descritivo;
            document.getElementById('aplicacao').value = proposta.aplicacao;
            document.getElementById('dataEnvio').value = proposta.dataEnvio;
            document.getElementById('status').value = proposta.status;
            document.getElementById('colocacaoPedido').value = proposta.colocacaoPedido;
            document.getElementById('numPedido').value = proposta.numPedido;
            document.getElementById('faturamento').value = proposta.faturamento;
            valorInput.value = (proposta.valor || 0).toLocaleString('pt-BR', {minimumFractionDigits: 2});
            document.getElementById('observacao').value = proposta.observacao;

            // Garante que o campo de faturamento apareça se houver Nº Pedido
            if (proposta.numPedido) {
                faturamentoGroup.style.display = 'block';
            } else {
                faturamentoGroup.style.display = 'none';
            }

            document.querySelector('#form-proposta button[type="submit"]').textContent = 'Atualizar Proposta';
            switchTab('inserir');
        }

        if (e.target.classList.contains('delete-btn')) {
            const index = parseInt(e.target.dataset.index, 10);
            if (confirm('Tem certeza que deseja excluir esta proposta?')) {
                propostas.splice(index, 1);
                localStorage.setItem('propostas_db', JSON.stringify(propostas));
                runAllUpdates();
            }
        }
    });

    // Filtros
    searchInput.addEventListener('input', renderPropostasTable);
    statusFilter.addEventListener('change', renderPropostasTable);

    //
    // --- LÓGICA DO DASHBOARD (KPIs e GRÁFICOS) ---
    //
    const updateKPIs = () => {
        const kpis = propostas.reduce((acc, p) => {
            acc.concluidas += p.status === 'Concluído' ? 1 : 0;
            acc.execucao += p.status === 'Em Andamento' ? 1 : 0;
            acc.aberto += p.colocacaoPedido === 'Em Aberto' ? 1 : 0;
            acc.aguardando += p.status === 'Aguardando Aprovação' ? 1 : 0;
            acc.elaborada += p.status === 'Sendo Elaborada' ? 1 : 0;
            acc.canceladas += p.status === 'Cancelado' ? 1 : 0;
            
            acc.valorTotal += p.valor;
            if(p.colocacaoPedido === 'Em Aberto') {
                acc.valorAberto += p.valor;
            }
            if(p.colocacaoPedido === 'OK' && p.faturamento && p.faturamento !== 'Aguardando') {
                acc.valorFaturado += p.valor; // Simplificação: considera valor total
            }
            return acc;
        }, {
            concluidas: 0, execucao: 0, aberto: 0, aguardando: 0, elaborada: 0, canceladas: 0,
            valorTotal: 0, valorAberto: 0, valorFaturado: 0
        });

        document.getElementById('kpi-concluidas').textContent = kpis.concluidas;
        document.getElementById('kpi-execucao').textContent = kpis.execucao;
        document.getElementById('kpi-aberto').textContent = kpis.aberto;
        document.getElementById('kpi-aguardando').textContent = kpis.aguardando;
        document.getElementById('kpi-elaborada').textContent = kpis.elaborada;
        document.getElementById('kpi-canceladas').textContent = kpis.canceladas;
        document.getElementById('kpi-valor-total').textContent = formatCurrency(kpis.valorTotal);
        document.getElementById('kpi-valor-aberto').textContent = formatCurrency(kpis.valorAberto);
        document.getElementById('kpi-valor-faturado').textContent = formatCurrency(kpis.valorFaturado);
    };

    const updateCharts = () => {
        // --- Gráfico de Pizza: Status ---
        const statusCounts = propostas.reduce((acc, p) => {
            acc[p.status] = (acc[p.status] || 0) + 1;
            return acc;
        }, {});
        
        const chartColors = {
            'Concluído': '#2ecc71',
            'Em Andamento': '#3498db',
            'Sendo Elaborada': '#9b59b6',
            'Aguardando Aprovação': '#f39c12',
            'Cancelado': '#e74c3c'
        };

        const statusData = {
            labels: Object.keys(statusCounts),
            datasets: [{
                data: Object.values(statusCounts),
                backgroundColor: Object.keys(statusCounts).map(status => chartColors[status] || '#bdc3c7')
            }]
        };
        renderChart('statusPizzaChart', 'pie', statusData);

        // --- Gráfico de Barras: Faturamento por Mês (Ano Atual) ---
        const faturamentoMes = Array(12).fill(0);
        const currentYear = new Date().getFullYear();
        propostas.forEach(p => {
            const data = new Date(p.dataEnvio + 'T00:00:00');
            if (p.colocacaoPedido === 'OK' && p.faturamento && data.getFullYear() === currentYear) {
                faturamentoMes[data.getMonth()] += p.valor;
            }
        });
        
        const faturamentoMesData = {
            labels: ['Jan', 'Fev', 'Mar', 'Abr', 'Mai', 'Jun', 'Jul', 'Ago', 'Set', 'Out', 'Nov', 'Dez'],
            datasets: [{
                label: 'Faturamento (R$)',
                data: faturamentoMes,
                backgroundColor: '#3498db'
            }]
        };
        renderChart('faturamentoMesChart', 'bar', faturamentoMesData);
        
        // --- Gráfico de Linha: Evolução Anual ---
        const evolucaoAnual = propostas.reduce((acc, p) => {
            const year = new Date(p.dataEnvio + 'T00:00:00').getFullYear();
            if (year) {
                 acc[year] = (acc[year] || 0) + p.valor;
            }
            return acc;
        }, {});
        
        const evolucaoData = {
            labels: Object.keys(evolucaoAnual).sort(),
            datasets: [{
                label: 'Valor Total de Propostas por Ano (R$)',
                data: Object.values(evolucaoAnual).sort((a,b) => a-b),
                borderColor: '#2c3e50',
                fill: false,
                tension: 0.1
            }]
        };
        renderChart('evolucaoAnualChart', 'line', evolucaoData);

        // --- Gráfico Barra Horizontal: Valor em Aberto por Solicitante ---
        const solicitanteAberto = propostas.reduce((acc, p) => {
            if (p.colocacaoPedido === 'Em Aberto') {
                acc[p.solicitante] = (acc[p.solicitante] || 0) + p.valor;
            }
            return acc;
        }, {});
        
        const solicitanteData = {
            labels: Object.keys(solicitanteAberto),
            datasets: [{
                label: 'Valor em Aberto (R$)',
                data: Object.values(solicitanteAberto),
                backgroundColor: '#e74c3c'
            }]
        };
        renderChart('solicitanteChart', 'bar', solicitanteData, { indexAxis: 'y' });

    };
    
    // Função genérica para renderizar ou atualizar gráficos
    const renderChart = (canvasId, type, data, options = {}) => {
        const ctx = document.getElementById(canvasId).getContext('2d');
        if (charts[canvasId]) {
            charts[canvasId].destroy(); // Destrói o gráfico anterior para evitar sobreposição
        }
        charts[canvasId] = new Chart(ctx, {
            type: type,
            data: data,
            options: {
                ...options,
                responsive: true,
                maintainAspectRatio: false
            }
        });
    };

    //
    // --- ROTINAS AUTOMÁTICAS ---
    //
    const autoCancelPropostas = () => {
        const sixMonthsAgo = new Date();
        sixMonthsAgo.setMonth(sixMonthsAgo.getMonth() - 6);
        let changed = false;

        propostas.forEach(p => {
            if (p.status === 'Aguardando Aprovação') {
                const dataProposta = new Date(p.dataEnvio);
                if (dataProposta < sixMonthsAgo) {
                    p.status = 'Cancelado';
                    changed = true;
                }
            }
        });

        if (changed) {
            localStorage.setItem('propostas_db', JSON.stringify(propostas));
            console.log('Rotina de cancelamento automático executada.');
        }
    };
    
    //
    // --- LÓGICA DA LISTA DE COBRANÇA ---
    //
    const renderCobrancaTable = () => {
        cobrancaTableBody.innerHTML = '';
        const propostasCobranca = propostas.filter(p => p.colocacaoPedido === 'Em Aberto');
        
        if (propostasCobranca.length === 0) {
            cobrancaTableBody.innerHTML = '<tr><td colspan="5" style="text-align:center;">Nenhuma proposta em aberto para cobrança.</td></tr>';
            return;
        }

        propostasCobranca.forEach(p => {
            const row = document.createElement('tr');
            row.innerHTML = `
                <td>${p.numProposta}</td>
                <td>${p.descritivo || '-'}</td>
                <td>${p.solicitante}</td>
                <td>${new Date(p.dataEnvio + 'T00:00:00').toLocaleDateString('pt-BR')}</td>
                <td>${formatCurrency(p.valor)}</td>
            `;
            cobrancaTableBody.appendChild(row);
        });
    };

    btnGerarEmail.addEventListener('click', () => {
        const propostasCobranca = propostas.filter(p => p.colocacaoPedido === 'Em Aberto');
        if (propostasCobranca.length === 0) {
            alert('Não há propostas para gerar e-mail de cobrança.');
            return;
        }

        let emailBody = "Prezados,\n\n";
        emailBody += "Gostaríamos de fazer o acompanhamento das seguintes propostas que se encontram em aberto:\n\n";
        
        let total = 0;
        propostasCobranca.forEach(p => {
            emailBody += `- Proposta Nº ${p.numProposta} (${p.descritivo || 'Sem descrição'}) - Valor: ${formatCurrency(p.valor)}\n`;
            total += p.valor;
        });

        emailBody += `\nValor Total em Aberto: ${formatCurrency(total)}\n\n`;
        emailBody += "Agradecemos a atenção e ficamos à disposição para qualquer esclarecimento.\n\n";
        emailBody += "Atenciosamente,";

        emailContent.value = emailBody;
        emailPreview.style.display = 'block';
    });

    //
    // --- EXPORTAÇÃO PARA XLSX ---
    //
    exportBtn.addEventListener('click', () => {
        // Utiliza os dados já filtrados na tela para exportação
        const searchTerm = searchInput.value.toLowerCase();
        const statusTerm = statusFilter.value;

        const dataToExport = propostas.filter(p => {
            const matchesSearch = p.numProposta.toLowerCase().includes(searchTerm) ||
                                  p.solicitante.toLowerCase().includes(searchTerm) ||
                                  p.descritivo.toLowerCase().includes(searchTerm);
            const matchesStatus = statusTerm ? p.status === statusTerm : true;
            return matchesSearch && matchesStatus;
        }).map(p => ({
            'Nº Proposta': p.numProposta,
            'Descritivo': p.descritivo,
            'Solicitante': p.solicitante,
            'Aplicação': p.aplicacao,
            'Data Envio': new Date(p.dataEnvio + 'T00:00:00').toLocaleDateString('pt-BR'),
            'Status': p.status,
            'Colocação Pedido': p.colocacaoPedido,
            'Nº Pedido': p.numPedido,
            'Faturamento': p.faturamento,
            'Valor': p.valor,
            'Observação': p.observacao
        }));

        const worksheet = XLSX.utils.json_to_sheet(dataToExport);
        const workbook = XLSX.utils.book_new();
        XLSX.utils.book_append_sheet(workbook, worksheet, "Propostas");

        // Formata a coluna de valor como moeda
        worksheet['!cols'] = [{ wch: 15 }, { wch: 40 }, { wch: 20 }, { wch: 15 }, { wch: 15 }, { wch: 20 }, { wch: 15 }, { wch: 15 }, { wch: 15 }, { wch: 15 }, { wch: 40 }];
        for(let i = 2; i <= dataToExport.length + 1; i++){
            const cellRef = `J${i}`;
            if(worksheet[cellRef]){
                worksheet[cellRef].t = 'n';
                worksheet[cellRef].z = 'R$ #,##0.00';
            }
        }
        
        XLSX.writeFile(workbook, "Controle_de_Propostas.xlsx");
    });
    
    //
    // --- INICIALIZAÇÃO DA APLICAÇÃO ---
    //
    function runAllUpdates() {
        renderPropostasTable();
        updateKPIs();
        updateCharts();
        renderCobrancaTable();
    }
    
    autoCancelPropostas(); // Executa a rotina na inicialização
    runAllUpdates(); // Executa todas as atualizações ao carregar a página
});