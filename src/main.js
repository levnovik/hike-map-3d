import { CesiumViewer } from './services/cesium-simple.js';
import { GPXParser } from './services/gpxParser.js';
import { TrackAnalyzer } from './services/analytics.js';
import { UIController } from './components/ui.js';
import { DataLoader } from './services/dataLoader.js';

class HikeMap3D {
    constructor() {
        this.viewer = null;
        this.gpxParser = new GPXParser();
        this.analyzer = new TrackAnalyzer();
        this.ui = new UIController();
        this.dataLoader = new DataLoader(this.gpxParser);
        this.loadedTracks = new Map();
        this.selectedTrack = null;

        this.init();
    }

    async init() {
        try {
            // Initialize Cesium viewer
            this.viewer = new CesiumViewer('cesiumContainer');
            await this.viewer.initialize();

            // Set up event handlers
            this.setupEventHandlers();

            // Initialize UI
            this.ui.initialize(this);

            console.log('🏔️ Hike Map 3D initialized successfully!');
        } catch (error) {
            console.error('Failed to initialize Hike Map 3D:', error);
            this.showError('Failed to initialize the application: ' + error.message);
        }
    }

    setupEventHandlers() {
        // File upload handler
        document.getElementById('gpxUpload').addEventListener('change', (event) => {
            this.handleFileUpload(event.target.files);
        });

        // Load sample data handler
        document.getElementById('loadSampleData').addEventListener('click', () => {
            this.loadSampleData();
        });

        // Map control handlers
        document.getElementById('toggleTerrain').addEventListener('click', () => {
            this.viewer.toggleTerrain();
        });

        document.getElementById('toggleDay').addEventListener('click', () => {
            this.viewer.toggleDayNight();
        });

        document.getElementById('resetView').addEventListener('click', () => {
            this.viewer.resetView();
        });

        // View option handlers
        document.getElementById('showElevation').addEventListener('change', (e) => {
            this.updateTrackVisualization();
        });

        document.getElementById('showWaypoints').addEventListener('change', (e) => {
            this.updateWaypointVisibility();
        });

        document.getElementById('clampToGround').addEventListener('change', (e) => {
            this.updateTrackClamping();
        });

        // Analysis panel handlers
        document.getElementById('closeAnalysis').addEventListener('click', () => {
            this.ui.hideAnalysisPanel();
        });

        document.getElementById('flyToTrack').addEventListener('click', () => {
            if (this.selectedTrack) {
                this.viewer.flyToTrack(this.selectedTrack);
            }
        });

        document.getElementById('exportTrack').addEventListener('click', () => {
            if (this.selectedTrack) {
                this.exportTrackData(this.selectedTrack);
            }
        });
    }

    async handleFileUpload(files) {
        if (!files || files.length === 0) return;

        this.showLoading('Parsing GPX files...');

        try {
            for (const file of files) {
                if (file.name.toLowerCase().endsWith('.gpx')) {
                    await this.loadGPXFile(file);
                }
            }
        } catch (error) {
            console.error('Error loading files:', error);
            this.showError('Error loading GPX files: ' + error.message);
        } finally {
            this.hideLoading();
        }
    }

    async loadGPXFile(file) {
        try {
            const text = await file.text();
            const trackData = await this.gpxParser.parse(text, file.name);

            if (trackData) {
                this.addTrack(trackData);
                console.log(`📍 Loaded track: ${trackData.name}`);
            }
        } catch (error) {
            console.error(`Error parsing ${file.name}:`, error);
            throw error;
        }
    }

    addTrack(trackData) {
        // Store track data
        this.loadedTracks.set(trackData.id, trackData);

        // Add to Cesium viewer
        this.viewer.addTrack(trackData);

        // Update UI
        this.ui.addTrackToList(trackData, () => {
            this.selectTrack(trackData.id);
        });
    }

    selectTrack(trackId) {
        const track = this.loadedTracks.get(trackId);
        if (!track) return;

        // Update selection
        this.selectedTrack = track;

        // Update UI
        this.ui.selectTrack(trackId);
        this.ui.showAnalysisPanel();

        // Analyze track
        const analysis = this.analyzer.analyze(track);
        this.ui.updateAnalysis(track, analysis);

        // Highlight track on map
        this.viewer.highlightTrack(trackId);
    }

    async loadSampleData() {
        this.showLoading('Loading sample hiking data...');

        try {
            // Load sample GPX files using DataLoader
            const sampleTracks = await this.dataLoader.loadSampleData();

            for (const track of sampleTracks) {
                this.addTrack(track);
            }

            // If no sample files were loaded, create programmatic samples
            if (sampleTracks.length === 0) {
                console.log('No sample files found, creating programmatic samples...');
                const fallbackTracks = this.createSampleTracks();
                for (const track of fallbackTracks) {
                    this.addTrack(track);
                }
            }

            // Fly to first track
            const allTracks = Array.from(this.loadedTracks.values());
            if (allTracks.length > 0) {
                this.viewer.flyToTrack(allTracks[0]);
            }

        } catch (error) {
            console.error('Error loading sample data:', error);
            this.showError('Error loading sample data: ' + error.message);
        } finally {
            this.hideLoading();
        }
    }

    createSampleTracks() {
        // Create some sample hiking tracks for demonstration
        const tracks = [];

        // Mount Rainier Loop Trail (Washington State)
        tracks.push({
            id: 'sample-1',
            name: 'Mount Rainier Summit Trail',
            description: 'Challenging summit hike with spectacular views',
            points: this.generateTrackPoints(
                46.8523, -121.7603,  // Mount Rainier coordinates
                15.2,  // 15.2 km distance
                1200,  // 1200m elevation gain
                100    // 100 points
            ),
            color: '#e74c3c',
            difficulty: 'Hard'
        });

        // Olympic Peninsula Coastal Trail
        tracks.push({
            id: 'sample-2',
            name: 'Olympic Coast Trail',
            description: 'Scenic coastal hike along pristine beaches',
            points: this.generateTrackPoints(
                47.9021, -124.4065,  // Olympic coast coordinates
                8.5,   // 8.5 km distance
                300,   // 300m elevation gain
                75     // 75 points
            ),
            color: '#3498db',
            difficulty: 'Moderate'
        });

        // Cascade Range Trail
        tracks.push({
            id: 'sample-3',
            name: 'Cascade Alpine Trail',
            description: 'High alpine trail through the Cascade Range',
            points: this.generateTrackPoints(
                47.7511, -121.1309,  // Snoqualmie Pass area
                12.1,  // 12.1 km distance
                850,   // 850m elevation gain
                90     // 90 points
            ),
            color: '#27ae60',
            difficulty: 'Moderate'
        });

        return tracks;
    }

    generateTrackPoints(startLat, startLon, distanceKm, elevationGainM, numPoints) {
        const points = [];
        const startElevation = 1000; // Start at 1000m elevation

        for (let i = 0; i < numPoints; i++) {
            const progress = i / (numPoints - 1);

            // Create a realistic hiking path with some randomness
            const bearing = (Math.sin(progress * Math.PI * 3) * 30) + (Math.random() - 0.5) * 20;
            const distance = (distanceKm * 1000 * progress) + (Math.random() - 0.5) * 100;

            // Calculate new position using bearing and distance
            const lat = startLat + (distance * Math.cos(bearing * Math.PI / 180)) / 111111;
            const lon = startLon + (distance * Math.sin(bearing * Math.PI / 180)) / (111111 * Math.cos(startLat * Math.PI / 180));

            // Create realistic elevation profile (gradual climb then descent)
            let elevation = startElevation;
            if (progress < 0.7) {
                // Climbing phase
                elevation += elevationGainM * (progress / 0.7) + Math.sin(progress * Math.PI * 4) * 50;
            } else {
                // Descent phase
                elevation += elevationGainM * (1 - (progress - 0.7) / 0.3) + Math.sin(progress * Math.PI * 4) * 30;
            }

            points.push({
                latitude: lat,
                longitude: lon,
                elevation: elevation,
                time: new Date(Date.now() + i * 60000) // 1 minute intervals
            });
        }

        return points;
    }

    updateTrackVisualization() {
        const showElevation = document.getElementById('showElevation').checked;
        this.viewer.updateTrackColors(showElevation);
    }

    updateWaypointVisibility() {
        const showWaypoints = document.getElementById('showWaypoints').checked;
        this.viewer.setWaypointVisibility(showWaypoints);
    }

    updateTrackClamping() {
        const clampToGround = document.getElementById('clampToGround').checked;
        this.viewer.setTrackClamping(clampToGround);
    }

    exportTrackData(track) {
        const analysis = this.analyzer.analyze(track);

        const exportData = {
            name: track.name,
            description: track.description,
            statistics: analysis,
            points: track.points,
            exportDate: new Date().toISOString()
        };

        const blob = new Blob([JSON.stringify(exportData, null, 2)], {
            type: 'application/json'
        });

        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `${track.name.replace(/[^a-zA-Z0-9]/g, '_')}_analysis.json`;
        a.click();
        URL.revokeObjectURL(url);
    }

    showLoading(text = 'Loading...') {
        const indicator = document.getElementById('loadingIndicator');
        const textElement = document.getElementById('loadingText');
        textElement.textContent = text;
        indicator.style.display = 'block';
    }

    hideLoading() {
        document.getElementById('loadingIndicator').style.display = 'none';
    }

    showError(message) {
        alert('Error: ' + message);
        console.error('Application error:', message);
    }
}

// Initialize the application when the page loads
document.addEventListener('DOMContentLoaded', () => {
    new HikeMap3D();
});