export class DataLoader {
    constructor(gpxParser) {
        this.gpxParser = gpxParser;
        this.sampleFiles = [
            'data/gpx/sample_mountain_trail.gpx',
            'data/gpx/coastal_walk.gpx',
            'data/gpx/forest_loop.gpx'
        ];
    }

    async loadSampleData() {
        const tracks = [];

        for (const filePath of this.sampleFiles) {
            try {
                const response = await fetch(filePath);
                if (!response.ok) {
                    console.warn(`Could not load ${filePath}: ${response.status}`);
                    continue;
                }

                const gpxText = await response.text();
                const fileName = filePath.split('/').pop();
                const trackData = await this.gpxParser.parse(gpxText, fileName);

                if (trackData) {
                    tracks.push(trackData);
                    console.log(`✅ Loaded sample track: ${trackData.name}`);
                }
            } catch (error) {
                console.error(`Failed to load ${filePath}:`, error);
            }
        }

        return tracks;
    }

    async loadGPXFromURL(url) {
        try {
            const response = await fetch(url);
            if (!response.ok) {
                throw new Error(`HTTP ${response.status}: ${response.statusText}`);
            }

            const gpxText = await response.text();
            const fileName = url.split('/').pop() || 'unknown.gpx';

            return await this.gpxParser.parse(gpxText, fileName);
        } catch (error) {
            console.error(`Failed to load GPX from URL ${url}:`, error);
            throw error;
        }
    }

    async loadGPXFromFile(file) {
        try {
            if (!GPXParser.isValidGPXFile(file)) {
                throw new Error('Invalid GPX file');
            }

            const gpxText = await GPXParser.readFileAsText(file);
            return await this.gpxParser.parse(gpxText, file.name);
        } catch (error) {
            console.error(`Failed to load GPX file ${file.name}:`, error);
            throw error;
        }
    }

    // Method to get list of available sample files
    getSampleFileList() {
        return this.sampleFiles.map(filePath => {
            const fileName = filePath.split('/').pop();
            const baseName = fileName.replace('.gpx', '').replace(/_/g, ' ');

            return {
                path: filePath,
                name: baseName,
                fileName: fileName
            };
        });
    }

    // Method to load a specific sample file
    async loadSpecificSampleFile(filePath) {
        try {
            const response = await fetch(filePath);
            if (!response.ok) {
                throw new Error(`HTTP ${response.status}: ${response.statusText}`);
            }

            const gpxText = await response.text();
            const fileName = filePath.split('/').pop();

            return await this.gpxParser.parse(gpxText, fileName);
        } catch (error) {
            console.error(`Failed to load specific sample file ${filePath}:`, error);
            throw error;
        }
    }

    // Method to validate a GPX file before loading
    async validateGPXFile(file) {
        try {
            if (!GPXParser.isValidGPXFile(file)) {
                return { valid: false, error: 'File is not a valid GPX file' };
            }

            if (file.size > 50 * 1024 * 1024) { // 50MB limit
                return { valid: false, error: 'File is too large (max 50MB)' };
            }

            // Try to read the first part of the file to check format
            const chunk = file.slice(0, 1024);
            const chunkText = await GPXParser.readFileAsText(chunk);

            if (!chunkText.includes('<?xml') || !chunkText.includes('<gpx')) {
                return { valid: false, error: 'File does not appear to be a valid GPX file' };
            }

            return { valid: true };
        } catch (error) {
            return { valid: false, error: 'Error validating file: ' + error.message };
        }
    }

    // Method to get file information without full parsing
    async getFileInfo(file) {
        try {
            const validation = await this.validateGPXFile(file);
            if (!validation.valid) {
                throw new Error(validation.error);
            }

            // Read first 5KB to extract basic metadata
            const chunk = file.slice(0, 5120);
            const chunkText = await GPXParser.readFileAsText(chunk);
            const parser = new DOMParser();
            const xmlDoc = parser.parseFromString(chunkText, 'text/xml');

            const info = {
                fileName: file.name,
                fileSize: file.size,
                lastModified: new Date(file.lastModified),
                name: 'Unknown',
                description: '',
                creator: '',
                trackCount: 0,
                waypointCount: 0
            };

            // Extract basic metadata
            const gpx = xmlDoc.documentElement;
            if (gpx && gpx.tagName === 'gpx') {
                info.creator = gpx.getAttribute('creator') || '';

                const metadata = gpx.querySelector('metadata');
                if (metadata) {
                    info.name = metadata.querySelector('name')?.textContent || file.name;
                    info.description = metadata.querySelector('desc')?.textContent || '';
                }

                // Count tracks and waypoints
                info.trackCount = gpx.querySelectorAll('trk').length;
                info.waypointCount = gpx.querySelectorAll('wpt').length;
            }

            return info;
        } catch (error) {
            throw new Error('Failed to get file info: ' + error.message);
        }
    }

    // Static method to create sample data programmatically
    static createSampleTrackData() {
        return {
            id: 'demo-track-' + Date.now(),
            name: 'Demo Trail',
            description: 'A sample trail for demonstration purposes',
            type: 'hiking',
            points: [
                { latitude: 47.7511, longitude: -121.1309, elevation: 1200, time: new Date() },
                { latitude: 47.7520, longitude: -121.1300, elevation: 1250, time: new Date(Date.now() + 300000) },
                { latitude: 47.7530, longitude: -121.1290, elevation: 1300, time: new Date(Date.now() + 600000) },
                { latitude: 47.7540, longitude: -121.1280, elevation: 1350, time: new Date(Date.now() + 900000) },
                { latitude: 47.7550, longitude: -121.1270, elevation: 1400, time: new Date(Date.now() + 1200000) }
            ],
            color: '#e74c3c',
            filename: 'demo_trail.gpx',
            metadata: {
                creator: 'HikeMap3D Demo',
                version: '1.1'
            }
        };
    }
}