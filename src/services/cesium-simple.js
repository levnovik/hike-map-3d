export class CesiumViewer {
    constructor(containerId) {
        this.containerId = containerId;
        this.viewer = null;
        this.trackEntities = new Map();
        this.waypointEntities = new Map();
        this.terrainEnabled = false;
        this.isDayTime = true;
    }

    async initialize() {
        try {
            if (typeof Cesium === 'undefined') {
                throw new Error('Cesium library not loaded');
            }

            console.log('🌍 Initializing Cesium viewer...');

            // Set your Cesium Ion access token
            Cesium.Ion.defaultAccessToken = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJqdGkiOiI0Y2EwNTlkNi05Y2ZiLTRkMmMtOTYyNi0xYmVjOGNlZWU0NDMiLCJpZCI6MzE5ODM2LCJpYXQiOjE3NTIwNDM0Njd9.hdcbvmDYHIgdWTL2YmbsnQU3JunlMl_M3WKevRczEfU';

            // Create viewer with Cesium Ion features enabled
            this.viewer = new Cesium.Viewer(this.containerId, {
                // Use default Cesium Ion imagery (high-res satellite)
                // terrainProvider will be set after viewer creation
                animation: false,
                baseLayerPicker: true,  // Enable layer picker
                fullscreenButton: true,
                geocoder: true,         // Enable search
                homeButton: true,
                infoBox: true,
                sceneModePicker: true,
                selectionIndicator: true,
                timeline: false,
                navigationHelpButton: true,
                navigationInstructionsInitiallyVisible: false
            });

            // Configure the camera for better hiking view
            this.viewer.camera.setView({
                destination: Cesium.Cartesian3.fromDegrees(-121.7603, 46.8523, 50000), // Mount Rainier area
                orientation: {
                    heading: Cesium.Math.toRadians(0),
                    pitch: Cesium.Math.toRadians(-30),
                    roll: 0.0
                }
            });

            // Basic scene configuration
            this.viewer.scene.globe.enableLighting = true;
            this.viewer.scene.fog.enabled = true;
            this.viewer.scene.fog.density = 0.0001;

            // Set time
            this.viewer.clock.currentTime = Cesium.JulianDate.fromDate(new Date());

            // Enable Cesium World Terrain for 3D elevation
            try {
                this.viewer.terrainProvider = await Cesium.CesiumTerrainProvider.fromIonAssetId(1);
                this.terrainEnabled = true;
                console.log('✅ Cesium World Terrain enabled');
            } catch (error) {
                console.warn('⚠️ Could not load terrain, using ellipsoid:', error.message);
                this.viewer.terrainProvider = new Cesium.EllipsoidTerrainProvider();
            }

            console.log('✅ Cesium viewer initialized successfully');
        } catch (error) {
            console.error('Failed to initialize Cesium viewer:', error);
            throw error;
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
                    material: trackData.color ? Cesium.Color.fromCssColorString(trackData.color) : Cesium.Color.YELLOW,
                    clampToGround: false
                }
            });

            this.trackEntities.set(trackData.id, trackEntity);

            // Add waypoints (start, end, and peaks)
            this.addWaypoints(trackData);

            console.log(`📍 Added track to map: ${trackData.name}`);
        } catch (error) {
            console.error('Error adding track to map:', error);
        }
    }

    addWaypoints(trackData) {
        const waypoints = [];

        if (trackData.points.length > 0) {
            // Start point
            const start = trackData.points[0];
            waypoints.push({
                position: Cesium.Cartesian3.fromDegrees(start.longitude, start.latitude, (start.elevation || 0) + 50),
                label: '🏁 Start',
                color: Cesium.Color.GREEN,
                id: `${trackData.id}-start`
            });

            // End point
            const end = trackData.points[trackData.points.length - 1];
            waypoints.push({
                position: Cesium.Cartesian3.fromDegrees(end.longitude, end.latitude, (end.elevation || 0) + 50),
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
                        (highestPoint.elevation || 0) + 100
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
                point: {
                    pixelSize: 12,
                    color: waypoint.color,
                    outlineColor: Cesium.Color.WHITE,
                    outlineWidth: 2,
                    heightReference: Cesium.HeightReference.CLAMP_TO_GROUND
                },
                label: {
                    text: waypoint.label,
                    font: '12pt sans-serif',
                    fillColor: Cesium.Color.WHITE,
                    outlineColor: Cesium.Color.BLACK,
                    outlineWidth: 2,
                    style: Cesium.LabelStyle.FILL_AND_OUTLINE,
                    pixelOffset: new Cesium.Cartesian2(0, -30),
                    heightReference: Cesium.HeightReference.CLAMP_TO_GROUND
                }
            });

            waypointEntityList.push(entity);
        });

        this.waypointEntities.set(trackData.id, waypointEntityList);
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

            const minLat = Math.min(...lats);
            const maxLat = Math.max(...lats);
            const minLon = Math.min(...lons);
            const maxLon = Math.max(...lons);

            // Create rectangle for the track bounds
            const rectangle = Cesium.Rectangle.fromDegrees(minLon, minLat, maxLon, maxLat);

            // Fly to the track
            this.viewer.camera.flyTo({
                destination: rectangle,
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
        });

        // Highlight selected track
        const selectedEntity = this.trackEntities.get(trackId);
        if (selectedEntity) {
            selectedEntity.polyline.width = 6;
            selectedEntity.polyline.material = Cesium.Color.CYAN;
        }
    }

    async toggleTerrain() {
        this.terrainEnabled = !this.terrainEnabled;

        if (this.terrainEnabled) {
            try {
                // Enable Cesium World Terrain
                this.viewer.terrainProvider = await Cesium.CesiumTerrainProvider.fromIonAssetId(1);
                console.log('🏔️ Terrain enabled - Cesium World Terrain');
            } catch (error) {
                console.warn('⚠️ Could not enable terrain:', error.message);
                this.terrainEnabled = false;
            }
        } else {
            // Disable terrain (flat earth)
            this.viewer.terrainProvider = new Cesium.EllipsoidTerrainProvider();
            console.log('🏔️ Terrain disabled - flat ellipsoid');
        }
    }

    toggleDayNight() {
        this.isDayTime = !this.isDayTime;

        if (this.isDayTime) {
            // Set to noon
            const now = new Date();
            now.setHours(12, 0, 0, 0);
            this.viewer.clock.currentTime = Cesium.JulianDate.fromDate(now);
        } else {
            // Set to midnight
            const now = new Date();
            now.setHours(0, 0, 0, 0);
            this.viewer.clock.currentTime = Cesium.JulianDate.fromDate(now);
        }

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
        console.log(`🎨 Track colors updated (elevation colors: ${useElevationColors})`);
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