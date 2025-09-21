export class CesiumViewer {
    constructor(containerId) {
        this.containerId = containerId;
        this.viewer = null;
        this.trackEntities = new Map();
        this.waypointEntities = new Map();
        this.terrainEnabled = true;
        this.isDayTime = true;
    }

    async initialize() {
        try {
            // Set Cesium access token (using Cesium's default for demo)
            if (typeof Cesium !== 'undefined') {
                // Configure Cesium
                Cesium.Ion.defaultAccessToken = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJqdGkiOiJlYWE1OWUxNy1mMWZiLTQzYjYtYWQ0OC0zMGVhZDU2YzdiMjAiLCJpZCI6MjU5MTMsInNjb3BlcyI6WyJhc3IiLCJnYyJdLCJpYXQiOjE1Njc4MDQ4MDl9.HADFji-8Yvbs1-SqKBRUB_UqWs6Fp5eDEh5gL2psjYI';

                // Create the viewer
                this.viewer = new Cesium.Viewer(this.containerId, {
                    // Terrain provider - use ellipsoid initially, add terrain later
                    terrainProvider: new Cesium.EllipsoidTerrainProvider(),

                    // Base imagery - use default for now
                    imageryProvider: false, // Use default Bing Maps

                    // Scene configuration
                    sceneMode: Cesium.SceneMode.SCENE3D,
                    requestRenderMode: true,
                    maximumRenderTimeChange: Infinity,

                    // UI elements
                    animation: false,
                    baseLayerPicker: true,
                    fullscreenButton: true,
                    geocoder: true,
                    homeButton: true,
                    infoBox: true,
                    sceneModePicker: true,
                    selectionIndicator: true,
                    timeline: false,
                    navigationHelpButton: true,
                    navigationInstructionsInitiallyVisible: false,

                    // Credit display
                    creditContainer: document.createElement('div')
                });

                // Configure the camera for better hiking view
                this.viewer.camera.setView({
                    destination: Cesium.Cartesian3.fromDegrees(-121.7603, 46.8523, 5000), // Mount Rainier area
                    orientation: {
                        heading: Cesium.Math.toRadians(0),
                        pitch: Cesium.Math.toRadians(-30),
                        roll: 0.0
                    }
                });

                // Enable terrain lighting
                this.viewer.scene.globe.enableLighting = true;

                // Set up fog for better depth perception
                this.viewer.scene.fog.enabled = true;
                this.viewer.scene.fog.density = 0.0001;

                // Configure lighting for hiking visualization
                this.viewer.clock.currentTime = Cesium.JulianDate.fromDate(new Date());
                this.viewer.clock.multiplier = 1;

                // Try to enable world terrain (this might fail with some Cesium versions)
                try {
                    if (Cesium.createWorldTerrain) {
                        this.viewer.terrainProvider = Cesium.createWorldTerrain({
                            requestWaterMask: true,
                            requestVertexNormals: true
                        });
                        console.log('✅ World terrain enabled');
                    } else if (Cesium.CesiumTerrainProvider) {
                        // Fallback to Cesium Ion terrain
                        this.viewer.terrainProvider = new Cesium.CesiumTerrainProvider({
                            url: Cesium.IonResource.fromAssetId(1)
                        });
                        console.log('✅ Cesium Ion terrain enabled');
                    }
                } catch (error) {
                    console.warn('⚠️ Terrain provider failed, using ellipsoid:', error.message);
                }

                // Add some base map layers for hiking
                this.addBaseMapLayers();

                console.log('✅ Cesium viewer initialized successfully');
            } else {
                throw new Error('Cesium library not loaded');
            }
        } catch (error) {
            console.error('Failed to initialize Cesium viewer:', error);
            throw error;
        }
    }

    addBaseMapLayers() {
        try {
            // Add OpenStreetMap for trail information
            if (Cesium.OpenStreetMapImageryProvider) {
                const osmProvider = new Cesium.OpenStreetMapImageryProvider({
                    url: 'https://a.tile.openstreetmap.org/'
                });
                this.viewer.imageryLayers.addImageryProvider(osmProvider, 0.3);
                console.log('✅ Added OpenStreetMap layer');
            }

            // Try to add USGS topographic maps for hiking
            if (Cesium.ArcGisMapServerImageryProvider) {
                try {
                    const usgsTopoProvider = new Cesium.ArcGisMapServerImageryProvider({
                        url: 'https://services.arcgisonline.com/ArcGIS/rest/services/USA_Topo_Maps/MapServer'
                    });
                    this.viewer.imageryLayers.addImageryProvider(usgsTopoProvider, 0.5);
                    console.log('✅ Added USGS topographic layer');
                } catch (error) {
                    console.warn('⚠️ Failed to add USGS topographic layer:', error.message);
                }
            }
        } catch (error) {
            console.warn('⚠️ Failed to add base map layers:', error.message);
        }
    }

    addTrack(trackData) {
        try {
            const positions = trackData.points.map(point =>
                Cesium.Cartesian3.fromDegrees(
                    point.longitude,
                    point.latitude,
                    point.elevation || 0
                )
            );

            // Create the track polyline
            const trackEntity = this.viewer.entities.add({
                id: `track-${trackData.id}`,
                name: trackData.name,
                description: trackData.description || '',
                polyline: {
                    positions: positions,
                    width: 4,
                    material: this.getTrackMaterial(trackData),
                    clampToGround: false,
                    classificationType: Cesium.ClassificationType.BOTH
                }
            });

            this.trackEntities.set(trackData.id, trackEntity);

            // Add waypoints (start, end, and peaks)
            this.addWaypoints(trackData);

            console.log(`📍 Added track to map: ${trackData.name}`);
        } catch (error) {
            console.error('Error adding track to map:', error);
            throw error;
        }
    }

    getTrackMaterial(trackData) {
        const color = trackData.color ? Cesium.Color.fromCssColorString(trackData.color) : Cesium.Color.YELLOW;

        // Create elevation-based gradient if points have elevation data
        if (trackData.points.some(p => p.elevation)) {
            return this.createElevationGradientMaterial(trackData.points, color);
        }

        return color;
    }

    createElevationGradientMaterial(points, baseColor) {
        // Calculate elevation range
        const elevations = points.map(p => p.elevation || 0);
        const minElevation = Math.min(...elevations);
        const maxElevation = Math.max(...elevations);
        const elevationRange = maxElevation - minElevation;

        if (elevationRange < 10) {
            // If there's minimal elevation change, use solid color
            return baseColor;
        }

        // Create a simple gradient based on elevation
        // For now, use solid color but we'll enhance this later
        return baseColor;
    }

    addWaypoints(trackData) {
        const waypoints = [];

        if (trackData.points.length > 0) {
            // Start point
            const start = trackData.points[0];
            waypoints.push({
                position: Cesium.Cartesian3.fromDegrees(start.longitude, start.latitude, (start.elevation || 0) + 10),
                label: '🏁 Start',
                color: Cesium.Color.GREEN,
                id: `${trackData.id}-start`
            });

            // End point
            const end = trackData.points[trackData.points.length - 1];
            waypoints.push({
                position: Cesium.Cartesian3.fromDegrees(end.longitude, end.latitude, (end.elevation || 0) + 10),
                label: '🏁 End',
                color: Cesium.Color.RED,
                id: `${trackData.id}-end`
            });

            // Highest point
            if (trackData.points.some(p => p.elevation)) {
                const highestPoint = trackData.points.reduce((max, point) =>
                    (point.elevation || 0) > (max.elevation || 0) ? point : max
                );

                waypoints.push({
                    position: Cesium.Cartesian3.fromDegrees(
                        highestPoint.longitude,
                        highestPoint.latitude,
                        (highestPoint.elevation || 0) + 15
                    ),
                    label: '⛰️ Peak',
                    color: Cesium.Color.GOLD,
                    id: `${trackData.id}-peak`
                });
            }
        }

        // Add waypoint entities
        const waypointEntityList = [];
        waypoints.forEach(waypoint => {
            const entity = this.viewer.entities.add({
                id: waypoint.id,
                position: waypoint.position,
                billboard: {
                    image: this.createWaypointIcon(waypoint.label),
                    verticalOrigin: Cesium.VerticalOrigin.BOTTOM,
                    scale: 0.8,
                    heightReference: Cesium.HeightReference.CLAMP_TO_GROUND
                },
                label: {
                    text: waypoint.label,
                    font: '12pt sans-serif',
                    fillColor: Cesium.Color.WHITE,
                    outlineColor: Cesium.Color.BLACK,
                    outlineWidth: 2,
                    style: Cesium.LabelStyle.FILL_AND_OUTLINE,
                    pixelOffset: new Cesium.Cartesian2(0, -40),
                    heightReference: Cesium.HeightReference.CLAMP_TO_GROUND
                }
            });

            waypointEntityList.push(entity);
        });

        this.waypointEntities.set(trackData.id, waypointEntityList);
    }

    createWaypointIcon(label) {
        // Create a simple colored circle icon
        const canvas = document.createElement('canvas');
        canvas.width = 32;
        canvas.height = 32;
        const ctx = canvas.getContext('2d');

        // Draw circle
        ctx.beginPath();
        ctx.arc(16, 16, 12, 0, 2 * Math.PI);
        ctx.fillStyle = '#ff4444';
        ctx.fill();
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 2;
        ctx.stroke();

        return canvas;
    }

    flyToTrack(trackData) {
        if (!trackData || !trackData.points || trackData.points.length === 0) {
            console.warn('No track data to fly to');
            return;
        }

        try {
            // Calculate bounding box
            const lats = trackData.points.map(p => p.latitude);
            const lons = trackData.points.map(p => p.longitude);
            const elevations = trackData.points.map(p => p.elevation || 0);

            const minLat = Math.min(...lats);
            const maxLat = Math.max(...lats);
            const minLon = Math.min(...lons);
            const maxLon = Math.max(...lons);
            const maxElevation = Math.max(...elevations);

            // Create rectangle for the track bounds
            const rectangle = Cesium.Rectangle.fromDegrees(minLon, minLat, maxLon, maxLat);

            // Calculate appropriate camera height
            const distance = Cesium.Cartesian3.distance(
                Cesium.Cartesian3.fromDegrees(minLon, minLat),
                Cesium.Cartesian3.fromDegrees(maxLon, maxLat)
            );
            const cameraHeight = Math.max(distance * 1.5, maxElevation * 3, 1000);

            // Fly to the track
            this.viewer.camera.flyTo({
                destination: Cesium.Rectangle.fromDegrees(minLon, minLat, maxLon, maxLat),
                orientation: {
                    heading: Cesium.Math.toRadians(0),
                    pitch: Cesium.Math.toRadians(-45),
                    roll: 0.0
                },
                duration: 3.0
            });

            console.log(`🎯 Flying to track: ${trackData.name}`);
        } catch (error) {
            console.error('Error flying to track:', error);
        }
    }

    highlightTrack(trackId) {
        // Reset all tracks to normal appearance
        this.trackEntities.forEach((entity, id) => {
            entity.polyline.width = 4;
            entity.polyline.material = entity.polyline.material._color || Cesium.Color.YELLOW;
        });

        // Highlight selected track
        const selectedEntity = this.trackEntities.get(trackId);
        if (selectedEntity) {
            selectedEntity.polyline.width = 6;
            selectedEntity.polyline.material = Cesium.Color.CYAN;
        }
    }

    toggleTerrain() {
        this.terrainEnabled = !this.terrainEnabled;

        if (this.terrainEnabled) {
            // Try different terrain providers based on what's available
            try {
                if (Cesium.createWorldTerrain) {
                    this.viewer.terrainProvider = Cesium.createWorldTerrain({
                        requestWaterMask: true,
                        requestVertexNormals: true
                    });
                } else if (Cesium.CesiumTerrainProvider) {
                    this.viewer.terrainProvider = new Cesium.CesiumTerrainProvider({
                        url: Cesium.IonResource.fromAssetId(1)
                    });
                } else {
                    // Fallback to ellipsoid if no terrain is available
                    this.terrainEnabled = false;
                    console.warn('⚠️ No terrain provider available');
                }
            } catch (error) {
                console.warn('⚠️ Failed to enable terrain:', error.message);
                this.terrainEnabled = false;
            }
        } else {
            this.viewer.terrainProvider = new Cesium.EllipsoidTerrainProvider();
        }

        console.log(`🏔️ Terrain ${this.terrainEnabled ? 'enabled' : 'disabled'}`);
    }

    toggleDayNight() {
        this.isDayTime = !this.isDayTime;

        const currentTime = this.viewer.clock.currentTime;
        let newTime;

        if (this.isDayTime) {
            // Set to noon
            newTime = Cesium.JulianDate.addHours(
                Cesium.JulianDate.fromDate(new Date()),
                12,
                new Cesium.JulianDate()
            );
        } else {
            // Set to midnight
            newTime = Cesium.JulianDate.fromDate(new Date());
        }

        this.viewer.clock.currentTime = newTime;
        console.log(`🌅 Switched to ${this.isDayTime ? 'day' : 'night'} time`);
    }

    resetView() {
        this.viewer.camera.setView({
            destination: Cesium.Cartesian3.fromDegrees(-121.7603, 46.8523, 50000),
            orientation: {
                heading: Cesium.Math.toRadians(0),
                pitch: Cesium.Math.toRadians(-30),
                roll: 0.0
            }
        });

        console.log('🏠 View reset to default');
    }

    updateTrackColors(useElevationColors) {
        this.trackEntities.forEach((entity, trackId) => {
            // This would update track colors based on elevation
            // For now, we'll keep the existing colors
            console.log(`🎨 Updated colors for track ${trackId}`);
        });
    }

    setWaypointVisibility(visible) {
        this.waypointEntities.forEach((waypoints) => {
            waypoints.forEach(waypoint => {
                waypoint.show = visible;
            });
        });

        console.log(`👁️ Waypoints ${visible ? 'shown' : 'hidden'}`);
    }

    setTrackClamping(clampToGround) {
        this.trackEntities.forEach((entity) => {
            entity.polyline.clampToGround = clampToGround;
        });

        console.log(`🗺️ Track clamping ${clampToGround ? 'enabled' : 'disabled'}`);
    }

    removeTrack(trackId) {
        // Remove track entity
        const trackEntity = this.trackEntities.get(trackId);
        if (trackEntity) {
            this.viewer.entities.remove(trackEntity);
            this.trackEntities.delete(trackId);
        }

        // Remove waypoint entities
        const waypoints = this.waypointEntities.get(trackId);
        if (waypoints) {
            waypoints.forEach(waypoint => {
                this.viewer.entities.remove(waypoint);
            });
            this.waypointEntities.delete(trackId);
        }

        console.log(`🗑️ Removed track: ${trackId}`);
    }

    destroy() {
        if (this.viewer) {
            this.viewer.destroy();
            this.viewer = null;
        }
    }
}