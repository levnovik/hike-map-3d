export class UIController {
    constructor() {
        this.app = null;
        this.selectedTrackId = null;
        this.elevationChart = null;
    }

    initialize(app) {
        this.app = app;
        this.setupEventListeners();
        console.log('🎨 UI Controller initialized');
    }

    setupEventListeners() {
        // Analysis panel toggle button at top right
        const toggleAnalysisBtn = document.createElement('button');
        toggleAnalysisBtn.className = 'btn btn-secondary';
        toggleAnalysisBtn.textContent = '📊 Analysis';
        toggleAnalysisBtn.style.cssText = `
            position: absolute;
            top: 70px;
            right: 10px;
            z-index: 1000;
        `;
        toggleAnalysisBtn.addEventListener('click', () => {
            this.toggleAnalysisPanel();
        });
        document.body.appendChild(toggleAnalysisBtn);

        // Make panels draggable
        this.makeDraggable(document.querySelector('.control-panel'));
        this.makeDraggable(document.querySelector('.analysis-panel'));
    }

    addTrackToList(trackData, selectCallback) {
        const trackList = document.getElementById('trackList');

        // Remove "no tracks" message if present
        const noTracksMsg = trackList.querySelector('[style*="text-align: center"]');
        if (noTracksMsg) {
            noTracksMsg.remove();
        }

        // Create track item
        const trackItem = document.createElement('div');
        trackItem.className = 'track-item';
        trackItem.dataset.trackId = trackData.id;

        // Format track information
        const distance = trackData.stats ? `${(trackData.stats.totalDistance / 1000).toFixed(1)}km` : 'Unknown distance';
        const elevation = trackData.stats && trackData.stats.elevationGain ? `${trackData.stats.elevationGain}m gain` : '';
        const difficulty = trackData.difficulty || 'Unknown difficulty';

        trackItem.innerHTML = `
            <div style="font-weight: bold; margin-bottom: 4px;">${trackData.name}</div>
            <div style="font-size: 0.8em; color: #ccc;">
                ${distance}${elevation ? ' • ' + elevation : ''}
            </div>
            <div style="font-size: 0.7em; color: #999; margin-top: 2px;">
                ${difficulty} ${trackData.type ? '• ' + trackData.type : ''}
            </div>
        `;

        // Add click handler
        trackItem.addEventListener('click', () => {
            selectCallback();
        });

        // Add to list
        trackList.appendChild(trackItem);

        console.log(`📝 Added track to UI: ${trackData.name}`);
    }

    selectTrack(trackId) {
        // Update visual selection
        const trackItems = document.querySelectorAll('.track-item');
        trackItems.forEach(item => {
            item.classList.remove('selected');
            if (item.dataset.trackId === trackId) {
                item.classList.add('selected');
            }
        });

        this.selectedTrackId = trackId;
    }

    showAnalysisPanel() {
        const panel = document.getElementById('analysisPanel');
        panel.style.display = 'block';
    }

    hideAnalysisPanel() {
        const panel = document.getElementById('analysisPanel');
        panel.style.display = 'none';
    }

    toggleAnalysisPanel() {
        const panel = document.getElementById('analysisPanel');
        if (panel.style.display === 'none' || panel.style.display === '') {
            panel.style.display = 'block';
        } else {
            panel.style.display = 'none';
        }
    }

    updateAnalysis(trackData, analysis) {
        // Update track name
        document.getElementById('trackName').textContent = trackData.name;

        // Show statistics
        const statsContainer = document.getElementById('trackStats');
        statsContainer.style.display = 'grid';

        // Update basic stats
        document.getElementById('totalDistance').textContent =
            (analysis.basic.totalDistance / 1000).toFixed(1);

        document.getElementById('totalElevation').textContent =
            analysis.elevation.hasElevationData ? analysis.elevation.totalGain : 'N/A';

        document.getElementById('maxElevation').textContent =
            analysis.elevation.hasElevationData ? analysis.elevation.maxElevation : 'N/A';

        document.getElementById('duration').textContent =
            analysis.basic.duration ? this.formatDuration(analysis.basic.duration) : 'N/A';

        // Show controls
        const controlsContainer = document.getElementById('trackControls');
        controlsContainer.style.display = 'block';

        // Update elevation chart
        this.updateElevationChart(analysis.chartData);

        // Add detailed analysis information
        this.updateDetailedAnalysis(trackData, analysis);

        console.log(`📊 Updated analysis for: ${trackData.name}`);
    }

    updateElevationChart(chartData) {
        const chartContainer = document.getElementById('chartContainer');
        const chartCanvas = document.getElementById('elevationChart');

        if (!chartData.hasData || chartData.elevation.length === 0) {
            chartContainer.style.display = 'none';
            return;
        }

        chartContainer.style.display = 'block';

        // Destroy existing chart completely
        if (this.elevationChart) {
            this.elevationChart.destroy();
            this.elevationChart = null;
        }

        // Create chart with minimal, static configuration
        const ctx = chartCanvas.getContext('2d');

        this.elevationChart = new Chart(ctx, {
            type: 'line',
            data: {
                datasets: [{
                    label: 'Elevation (m)',
                    data: chartData.elevation,
                    borderColor: '#4CAF50',
                    backgroundColor: 'rgba(76, 175, 80, 0.1)',
                    fill: true,
                    tension: 0.1,
                    pointRadius: 0,
                    pointHoverRadius: 4
                }]
            },
            options: {
                responsive: false, // Disable responsive to prevent resize loops
                maintainAspectRatio: false,
                animation: false, // Completely disable animations
                plugins: {
                    legend: {
                        display: false
                    }
                },
                scales: {
                    x: {
                        type: 'linear',
                        title: {
                            display: true,
                            text: 'Distance (km)',
                            color: '#fff'
                        },
                        ticks: {
                            color: '#ccc'
                        }
                    },
                    y: {
                        title: {
                            display: true,
                            text: 'Elevation (m)',
                            color: '#fff'
                        },
                        ticks: {
                            color: '#ccc'
                        }
                    }
                }
            }
        });

        console.log('📊 Static elevation chart created');
    }

    updateDetailedAnalysis(trackData, analysis) {
        // Add or update detailed analysis section
        let detailsSection = document.getElementById('detailedAnalysis');

        if (!detailsSection) {
            detailsSection = document.createElement('div');
            detailsSection.id = 'detailedAnalysis';
            detailsSection.style.marginTop = '20px';
            document.getElementById('analysisPanel').appendChild(detailsSection);
        }

        const summary = analysis.summary;

        detailsSection.innerHTML = `
            <div style="margin-bottom: 15px;">
                <h4>📋 Summary</h4>
                <div style="background: rgba(255, 255, 255, 0.1); padding: 10px; border-radius: 4px;">
                    <div style="font-weight: bold; margin-bottom: 5px;">${summary.title}</div>
                    <div style="font-size: 0.9em; margin-bottom: 8px;">${summary.description}</div>
                    <div style="font-size: 0.8em; color: #4CAF50;">
                        Difficulty: ${analysis.difficulty.level} (Score: ${analysis.difficulty.score})
                    </div>
                </div>
            </div>

            ${summary.highlights.length > 0 ? `
            <div style="margin-bottom: 15px;">
                <h4>⭐ Highlights</h4>
                <ul style="margin: 0; padding-left: 20px; font-size: 0.9em;">
                    ${summary.highlights.map(highlight => `<li>${highlight}</li>`).join('')}
                </ul>
            </div>
            ` : ''}

            ${analysis.elevation.hasElevationData ? `
            <div style="margin-bottom: 15px;">
                <h4>📈 Elevation Details</h4>
                <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 8px; font-size: 0.9em;">
                    <div>Min: ${analysis.elevation.minElevation}m</div>
                    <div>Max: ${analysis.elevation.maxElevation}m</div>
                    <div>Gain: ${analysis.elevation.totalGain}m</div>
                    <div>Loss: ${analysis.elevation.totalLoss}m</div>
                    <div>Net: ${analysis.elevation.netGain}m</div>
                    <div>Avg: ${analysis.elevation.averageElevation}m</div>
                </div>
            </div>
            ` : ''}

            ${analysis.speed.hasSpeedData ? `
            <div style="margin-bottom: 15px;">
                <h4>🚶 Speed Analysis</h4>
                <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 8px; font-size: 0.9em;">
                    <div>Avg Speed: ${analysis.speed.averageSpeed || 'N/A'} km/h</div>
                    <div>Max Speed: ${analysis.speed.maxSpeed || 'N/A'} km/h</div>
                    <div>Moving Speed: ${analysis.speed.averageMovingSpeed || 'N/A'} km/h</div>
                    <div>Moving Time: ${this.formatDuration(analysis.speed.totalMovingTime * 1000)}</div>
                </div>
            </div>
            ` : ''}

            ${summary.recommendations.length > 0 ? `
            <div style="margin-bottom: 15px;">
                <h4>💡 Recommendations</h4>
                <ul style="margin: 0; padding-left: 20px; font-size: 0.9em; color: #FFC107;">
                    ${summary.recommendations.map(rec => `<li>${rec}</li>`).join('')}
                </ul>
            </div>
            ` : ''}

            <div style="margin-top: 20px; padding-top: 15px; border-top: 1px solid rgba(255, 255, 255, 0.2);">
                <div style="font-size: 0.8em; color: #888;">
                    Track ID: ${trackData.id}<br>
                    Points: ${analysis.basic.totalPoints}<br>
                    ${trackData.filename ? `File: ${trackData.filename}` : ''}
                </div>
            </div>
        `;
    }

    makeDraggable(element) {
        if (!element) return;

        let pos1 = 0, pos2 = 0, pos3 = 0, pos4 = 0;

        // Create drag handle
        const dragHandle = document.createElement('div');
        dragHandle.style.cssText = `
            position: absolute;
            top: 0;
            left: 0;
            right: 0;
            height: 30px;
            cursor: move;
            background: rgba(255, 255, 255, 0.1);
            border-radius: 8px 8px 0 0;
            display: flex;
            align-items: center;
            justify-content: center;
            font-size: 12px;
            color: #999;
        `;
        dragHandle.textContent = '⋮⋮⋮';

        element.style.position = 'absolute';
        element.style.paddingTop = '40px';
        element.insertBefore(dragHandle, element.firstChild);

        dragHandle.onmousedown = dragMouseDown;

        function dragMouseDown(e) {
            e = e || window.event;
            e.preventDefault();
            pos3 = e.clientX;
            pos4 = e.clientY;
            document.onmouseup = closeDragElement;
            document.onmousemove = elementDrag;
        }

        function elementDrag(e) {
            e = e || window.event;
            e.preventDefault();
            pos1 = pos3 - e.clientX;
            pos2 = pos4 - e.clientY;
            pos3 = e.clientX;
            pos4 = e.clientY;

            const newTop = element.offsetTop - pos2;
            const newLeft = element.offsetLeft - pos1;

            // Keep within viewport
            const maxTop = window.innerHeight - element.offsetHeight;
            const maxLeft = window.innerWidth - element.offsetWidth;

            element.style.top = Math.max(0, Math.min(newTop, maxTop)) + 'px';
            element.style.left = Math.max(0, Math.min(newLeft, maxLeft)) + 'px';
        }

        function closeDragElement() {
            document.onmouseup = null;
            document.onmousemove = null;
        }
    }

    formatDuration(milliseconds) {
        if (!milliseconds) return 'N/A';

        const hours = Math.floor(milliseconds / (1000 * 60 * 60));
        const minutes = Math.floor((milliseconds % (1000 * 60 * 60)) / (1000 * 60));
        const seconds = Math.floor((milliseconds % (1000 * 60)) / 1000);

        if (hours > 0) {
            return `${hours}h ${minutes}m`;
        } else if (minutes > 0) {
            return `${minutes}m ${seconds}s`;
        } else {
            return `${seconds}s`;
        }
    }

    showNotification(message, type = 'info') {
        // Create notification element
        const notification = document.createElement('div');
        notification.style.cssText = `
            position: fixed;
            top: 20px;
            right: 20px;
            background: ${type === 'error' ? '#e74c3c' : type === 'success' ? '#27ae60' : '#3498db'};
            color: white;
            padding: 15px 20px;
            border-radius: 4px;
            z-index: 10000;
            box-shadow: 0 4px 6px rgba(0, 0, 0, 0.1);
            max-width: 300px;
            font-size: 14px;
        `;
        notification.textContent = message;

        document.body.appendChild(notification);

        // Remove after 3 seconds
        setTimeout(() => {
            if (notification.parentNode) {
                notification.parentNode.removeChild(notification);
            }
        }, 3000);
    }

    updateLoadingIndicator(text, progress = null) {
        const indicator = document.getElementById('loadingIndicator');
        const textElement = document.getElementById('loadingText');

        textElement.textContent = text;

        if (progress !== null) {
            // Add progress bar if not exists
            let progressBar = indicator.querySelector('.progress-bar');
            if (!progressBar) {
                progressBar = document.createElement('div');
                progressBar.className = 'progress-bar';
                progressBar.style.cssText = `
                    width: 100%;
                    height: 4px;
                    background: rgba(255, 255, 255, 0.2);
                    margin-top: 10px;
                    border-radius: 2px;
                    overflow: hidden;
                `;

                const progressFill = document.createElement('div');
                progressFill.className = 'progress-fill';
                progressFill.style.cssText = `
                    height: 100%;
                    background: #4CAF50;
                    width: 0%;
                    transition: width 0.3s ease;
                `;

                progressBar.appendChild(progressFill);
                textElement.parentNode.appendChild(progressBar);
            }

            const progressFill = progressBar.querySelector('.progress-fill');
            progressFill.style.width = `${Math.min(100, Math.max(0, progress))}%`;
        }
    }

    clearTrackList() {
        const trackList = document.getElementById('trackList');
        trackList.innerHTML = `
            <div class="track-item" style="text-align: center; color: #888;">
                No tracks loaded yet
            </div>
        `;
    }

    getSelectedTrackId() {
        return this.selectedTrackId;
    }

    destroy() {
        if (this.elevationChart) {
            this.elevationChart.destroy();
            this.elevationChart = null;
        }
    }
}