export class GPXParser {
    constructor() {
        this.parser = new DOMParser();
    }

    async parse(gpxText, filename = 'unknown.gpx') {
        try {
            const xmlDoc = this.parser.parseFromString(gpxText, 'text/xml');

            // Check for parsing errors
            const parseError = xmlDoc.querySelector('parsererror');
            if (parseError) {
                throw new Error('Invalid GPX format: ' + parseError.textContent);
            }

            // Extract track data
            const trackData = this.extractTrackData(xmlDoc, filename);

            if (!trackData || !trackData.points || trackData.points.length === 0) {
                throw new Error('No valid track data found in GPX file');
            }

            console.log(`📄 Parsed GPX: ${trackData.name} with ${trackData.points.length} points`);
            return trackData;

        } catch (error) {
            console.error('GPX parsing error:', error);
            throw new Error(`Failed to parse GPX file "${filename}": ${error.message}`);
        }
    }

    extractTrackData(xmlDoc, filename) {
        const gpx = xmlDoc.documentElement;

        // Try to get track from <trk> elements first
        let tracks = Array.from(gpx.querySelectorAll('trk'));

        // If no tracks, try route elements
        if (tracks.length === 0) {
            tracks = Array.from(gpx.querySelectorAll('rte'));
        }

        // If no tracks or routes, try waypoints
        if (tracks.length === 0) {
            const waypoints = Array.from(gpx.querySelectorAll('wpt'));
            if (waypoints.length > 0) {
                return this.createTrackFromWaypoints(waypoints, filename);
            }
        }

        if (tracks.length === 0) {
            throw new Error('No tracks, routes, or waypoints found in GPX file');
        }

        // Use the first track (most GPX files have only one)
        const track = tracks[0];

        // Extract basic track information
        const trackData = {
            id: this.generateTrackId(filename),
            name: this.getElementText(track, 'name') || this.getBaseName(filename),
            description: this.getElementText(track, 'desc') || '',
            type: this.getElementText(track, 'type') || 'hiking',
            points: [],
            metadata: this.extractMetadata(gpx),
            color: this.generateTrackColor(),
            filename: filename
        };

        // Extract track segments and points
        const segments = track.querySelectorAll('trkseg, rtept');

        if (segments.length === 0) {
            // Try direct track points if no segments
            const points = track.querySelectorAll('trkpt, rtept');
            trackData.points = this.extractPoints(points);
        } else {
            // Process all segments
            segments.forEach(segment => {
                const points = segment.querySelectorAll('trkpt, rtept');
                trackData.points.push(...this.extractPoints(points));
            });
        }

        // Calculate additional metadata
        trackData.stats = this.calculateBasicStats(trackData.points);

        return trackData;
    }

    createTrackFromWaypoints(waypoints, filename) {
        const trackData = {
            id: this.generateTrackId(filename),
            name: this.getBaseName(filename),
            description: 'Track created from waypoints',
            type: 'waypoints',
            points: this.extractPoints(waypoints),
            metadata: {},
            color: this.generateTrackColor(),
            filename: filename
        };

        trackData.stats = this.calculateBasicStats(trackData.points);
        return trackData;
    }

    extractPoints(pointElements) {
        const points = [];

        Array.from(pointElements).forEach((point, index) => {
            try {
                const lat = parseFloat(point.getAttribute('lat'));
                const lon = parseFloat(point.getAttribute('lon'));

                if (isNaN(lat) || isNaN(lon)) {
                    console.warn(`Invalid coordinates at point ${index}: lat=${lat}, lon=${lon}`);
                    return;
                }

                const trackPoint = {
                    latitude: lat,
                    longitude: lon,
                    elevation: this.parseElevation(point),
                    time: this.parseTime(point),
                    name: this.getElementText(point, 'name'),
                    description: this.getElementText(point, 'desc')
                };

                // Add additional GPX extensions if present
                const extensions = this.parseExtensions(point);
                if (extensions) {
                    trackPoint.extensions = extensions;
                }

                points.push(trackPoint);
            } catch (error) {
                console.warn(`Error parsing point ${index}:`, error);
            }
        });

        return points;
    }

    parseElevation(point) {
        const eleElement = point.querySelector('ele');
        if (eleElement && eleElement.textContent) {
            const elevation = parseFloat(eleElement.textContent);
            return isNaN(elevation) ? null : elevation;
        }
        return null;
    }

    parseTime(point) {
        const timeElement = point.querySelector('time');
        if (timeElement && timeElement.textContent) {
            try {
                return new Date(timeElement.textContent);
            } catch (error) {
                console.warn('Invalid time format:', timeElement.textContent);
            }
        }
        return null;
    }

    parseExtensions(point) {
        const extensions = {};
        const extElement = point.querySelector('extensions');

        if (extElement) {
            // Parse common Garmin extensions
            const heartRate = this.getElementText(extElement, 'hr, gpxtpx\\:hr');
            if (heartRate) extensions.heartRate = parseInt(heartRate);

            const cadence = this.getElementText(extElement, 'cad, gpxtpx\\:cad');
            if (cadence) extensions.cadence = parseInt(cadence);

            const temperature = this.getElementText(extElement, 'atemp, gpxtpx\\:atemp');
            if (temperature) extensions.temperature = parseFloat(temperature);

            const speed = this.getElementText(extElement, 'speed, gpxtpx\\:speed');
            if (speed) extensions.speed = parseFloat(speed);

            const power = this.getElementText(extElement, 'power, gpxtpx\\:power');
            if (power) extensions.power = parseInt(power);
        }

        return Object.keys(extensions).length > 0 ? extensions : null;
    }

    extractMetadata(gpx) {
        const metadata = {};

        // Basic GPX metadata
        metadata.creator = gpx.getAttribute('creator') || 'Unknown';
        metadata.version = gpx.getAttribute('version') || '1.1';

        // Metadata element
        const metadataElement = gpx.querySelector('metadata');
        if (metadataElement) {
            metadata.name = this.getElementText(metadataElement, 'name');
            metadata.description = this.getElementText(metadataElement, 'desc');
            metadata.author = this.getElementText(metadataElement, 'author name');
            metadata.time = this.parseTime(metadataElement);

            // Bounds
            const bounds = metadataElement.querySelector('bounds');
            if (bounds) {
                metadata.bounds = {
                    minLat: parseFloat(bounds.getAttribute('minlat')),
                    maxLat: parseFloat(bounds.getAttribute('maxlat')),
                    minLon: parseFloat(bounds.getAttribute('minlon')),
                    maxLon: parseFloat(bounds.getAttribute('maxlon'))
                };
            }
        }

        return metadata;
    }

    calculateBasicStats(points) {
        if (!points || points.length === 0) {
            return {
                totalDistance: 0,
                elevationGain: 0,
                elevationLoss: 0,
                minElevation: null,
                maxElevation: null,
                duration: null,
                averageSpeed: null
            };
        }

        let totalDistance = 0;
        let elevationGain = 0;
        let elevationLoss = 0;
        let minElevation = null;
        let maxElevation = null;

        const pointsWithElevation = points.filter(p => p.elevation !== null);
        const pointsWithTime = points.filter(p => p.time !== null);

        // Calculate distance and elevation stats
        for (let i = 1; i < points.length; i++) {
            const prev = points[i - 1];
            const curr = points[i];

            // Distance calculation using Haversine formula
            const distance = this.calculateDistance(
                prev.latitude, prev.longitude,
                curr.latitude, curr.longitude
            );
            totalDistance += distance;

            // Elevation calculations
            if (prev.elevation !== null && curr.elevation !== null) {
                const elevationDiff = curr.elevation - prev.elevation;
                if (elevationDiff > 0) {
                    elevationGain += elevationDiff;
                } else {
                    elevationLoss += Math.abs(elevationDiff);
                }
            }
        }

        // Min/max elevation
        if (pointsWithElevation.length > 0) {
            const elevations = pointsWithElevation.map(p => p.elevation);
            minElevation = Math.min(...elevations);
            maxElevation = Math.max(...elevations);
        }

        // Duration and speed calculations
        let duration = null;
        let averageSpeed = null;

        if (pointsWithTime.length >= 2) {
            const startTime = pointsWithTime[0].time;
            const endTime = pointsWithTime[pointsWithTime.length - 1].time;
            duration = endTime.getTime() - startTime.getTime(); // milliseconds

            if (duration > 0 && totalDistance > 0) {
                averageSpeed = (totalDistance / 1000) / (duration / 3600000); // km/h
            }
        }

        return {
            totalDistance: Math.round(totalDistance), // meters
            elevationGain: Math.round(elevationGain), // meters
            elevationLoss: Math.round(elevationLoss), // meters
            minElevation: minElevation ? Math.round(minElevation) : null,
            maxElevation: maxElevation ? Math.round(maxElevation) : null,
            duration: duration, // milliseconds
            averageSpeed: averageSpeed ? Math.round(averageSpeed * 10) / 10 : null, // km/h
            pointCount: points.length
        };
    }

    calculateDistance(lat1, lon1, lat2, lon2) {
        // Haversine formula for calculating distance between two lat/lon points
        const R = 6371000; // Earth's radius in meters
        const dLat = this.toRadians(lat2 - lat1);
        const dLon = this.toRadians(lon2 - lon1);
        const a = Math.sin(dLat / 2) * Math.sin(dLat / 2) +
                  Math.cos(this.toRadians(lat1)) * Math.cos(this.toRadians(lat2)) *
                  Math.sin(dLon / 2) * Math.sin(dLon / 2);
        const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
        return R * c;
    }

    toRadians(degrees) {
        return degrees * (Math.PI / 180);
    }

    getElementText(parent, selector) {
        const element = parent.querySelector(selector);
        return element ? element.textContent.trim() : null;
    }

    generateTrackId(filename) {
        // Generate a unique ID based on filename and timestamp
        const timestamp = Date.now();
        const nameHash = this.simpleHash(filename);
        return `track-${nameHash}-${timestamp}`;
    }

    simpleHash(str) {
        let hash = 0;
        for (let i = 0; i < str.length; i++) {
            const char = str.charCodeAt(i);
            hash = ((hash << 5) - hash) + char;
            hash = hash & hash; // Convert to 32-bit integer
        }
        return Math.abs(hash).toString(16);
    }

    getBaseName(filename) {
        // Extract base name from filename
        return filename.replace(/\.[^/.]+$/, '').replace(/[-_]/g, ' ');
    }

    generateTrackColor() {
        // Generate a random color for the track
        const colors = [
            '#e74c3c', '#3498db', '#2ecc71', '#f39c12',
            '#9b59b6', '#1abc9c', '#e67e22', '#34495e',
            '#e91e63', '#ff5722', '#795548', '#607d8b'
        ];
        return colors[Math.floor(Math.random() * colors.length)];
    }

    // Static method to validate GPX file
    static isValidGPXFile(file) {
        return file && file.name && file.name.toLowerCase().endsWith('.gpx');
    }

    // Static method to read file as text
    static async readFileAsText(file) {
        return new Promise((resolve, reject) => {
            const reader = new FileReader();
            reader.onload = (e) => resolve(e.target.result);
            reader.onerror = (e) => reject(new Error('Failed to read file'));
            reader.readAsText(file);
        });
    }
}