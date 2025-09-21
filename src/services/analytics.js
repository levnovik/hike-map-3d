export class TrackAnalyzer {
    constructor() {
        this.smoothingWindow = 5; // Points to use for smoothing calculations
    }

    analyze(trackData) {
        if (!trackData || !trackData.points || trackData.points.length === 0) {
            return this.getEmptyAnalysis();
        }

        const analysis = {
            basic: this.analyzeBasicStats(trackData.points),
            elevation: this.analyzeElevation(trackData.points),
            speed: this.analyzeSpeed(trackData.points),
            difficulty: this.calculateDifficulty(trackData.points),
            segments: this.analyzeSegments(trackData.points),
            chartData: this.generateChartData(trackData.points)
        };

        // Add some derived metrics
        analysis.summary = this.generateSummary(analysis);

        return analysis;
    }

    analyzeBasicStats(points) {
        const stats = {
            totalPoints: points.length,
            totalDistance: 0,
            startTime: null,
            endTime: null,
            duration: null,
            bounds: null
        };

        if (points.length === 0) return stats;

        // Calculate total distance
        for (let i = 1; i < points.length; i++) {
            const distance = this.calculateDistance(
                points[i - 1].latitude, points[i - 1].longitude,
                points[i].latitude, points[i].longitude
            );
            stats.totalDistance += distance;
        }

        // Time analysis
        const pointsWithTime = points.filter(p => p.time);
        if (pointsWithTime.length >= 2) {
            stats.startTime = pointsWithTime[0].time;
            stats.endTime = pointsWithTime[pointsWithTime.length - 1].time;
            stats.duration = stats.endTime.getTime() - stats.startTime.getTime();
        }

        // Calculate bounds
        const lats = points.map(p => p.latitude);
        const lons = points.map(p => p.longitude);
        stats.bounds = {
            north: Math.max(...lats),
            south: Math.min(...lats),
            east: Math.max(...lons),
            west: Math.min(...lons)
        };

        return stats;
    }

    analyzeElevation(points) {
        const pointsWithElevation = points.filter(p => p.elevation !== null && p.elevation !== undefined);

        if (pointsWithElevation.length === 0) {
            return {
                hasElevationData: false,
                totalGain: 0,
                totalLoss: 0,
                netGain: 0,
                minElevation: null,
                maxElevation: null,
                averageElevation: null,
                elevationProfile: []
            };
        }

        const elevations = pointsWithElevation.map(p => p.elevation);
        let totalGain = 0;
        let totalLoss = 0;

        // Calculate elevation gain/loss with smoothing to avoid GPS noise
        const smoothedElevations = this.smoothElevationData(elevations);

        for (let i = 1; i < smoothedElevations.length; i++) {
            const diff = smoothedElevations[i] - smoothedElevations[i - 1];
            if (diff > 0) {
                totalGain += diff;
            } else {
                totalLoss += Math.abs(diff);
            }
        }

        return {
            hasElevationData: true,
            totalGain: Math.round(totalGain),
            totalLoss: Math.round(totalLoss),
            netGain: Math.round(totalGain - totalLoss),
            minElevation: Math.round(Math.min(...elevations)),
            maxElevation: Math.round(Math.max(...elevations)),
            averageElevation: Math.round(elevations.reduce((a, b) => a + b) / elevations.length),
            elevationProfile: this.generateElevationProfile(pointsWithElevation)
        };
    }

    analyzeSpeed(points) {
        const pointsWithTime = points.filter(p => p.time);

        if (pointsWithTime.length < 2) {
            return {
                hasSpeedData: false,
                averageSpeed: null,
                maxSpeed: null,
                averageMovingSpeed: null,
                totalMovingTime: null,
                totalStoppedTime: null
            };
        }

        const speeds = [];
        let totalMovingTime = 0;
        let totalDistance = 0;

        for (let i = 1; i < pointsWithTime.length; i++) {
            const prev = pointsWithTime[i - 1];
            const curr = pointsWithTime[i];

            const distance = this.calculateDistance(
                prev.latitude, prev.longitude,
                curr.latitude, curr.longitude
            );

            const timeDiff = (curr.time.getTime() - prev.time.getTime()) / 1000; // seconds

            if (timeDiff > 0) {
                const speed = (distance / timeDiff) * 3.6; // km/h
                speeds.push(speed);

                // Consider speeds > 0.5 km/h as moving
                if (speed > 0.5) {
                    totalMovingTime += timeDiff;
                    totalDistance += distance;
                }
            }
        }

        const totalTime = (pointsWithTime[pointsWithTime.length - 1].time.getTime() - pointsWithTime[0].time.getTime()) / 1000;

        return {
            hasSpeedData: true,
            averageSpeed: speeds.length > 0 ? Math.round((speeds.reduce((a, b) => a + b) / speeds.length) * 10) / 10 : null,
            maxSpeed: speeds.length > 0 ? Math.round(Math.max(...speeds) * 10) / 10 : null,
            averageMovingSpeed: totalMovingTime > 0 ? Math.round(((totalDistance / 1000) / (totalMovingTime / 3600)) * 10) / 10 : null,
            totalMovingTime: Math.round(totalMovingTime),
            totalStoppedTime: Math.round(totalTime - totalMovingTime)
        };
    }

    calculateDifficulty(points) {
        if (points.length === 0) {
            return { level: 'Unknown', score: 0, factors: {} };
        }

        let score = 0;
        const factors = {};

        // Distance factor (longer = harder)
        let totalDistance = 0;
        for (let i = 1; i < points.length; i++) {
            totalDistance += this.calculateDistance(
                points[i - 1].latitude, points[i - 1].longitude,
                points[i].latitude, points[i].longitude
            );
        }
        totalDistance = totalDistance / 1000; // Convert to km

        const distanceScore = Math.min(totalDistance / 2, 10); // Max 10 points for 20km+
        score += distanceScore;
        factors.distance = { score: distanceScore, value: totalDistance };

        // Elevation gain factor
        const pointsWithElevation = points.filter(p => p.elevation !== null);
        if (pointsWithElevation.length > 1) {
            const elevationAnalysis = this.analyzeElevation(points);
            const elevationScore = Math.min(elevationAnalysis.totalGain / 100, 10); // Max 10 points for 1000m+
            score += elevationScore;
            factors.elevationGain = { score: elevationScore, value: elevationAnalysis.totalGain };

            // Steepness factor (rate of elevation change)
            const steepnessScore = this.calculateSteepnessScore(points);
            score += steepnessScore;
            factors.steepness = { score: steepnessScore, value: steepnessScore };
        }

        // Duration factor (if available)
        const pointsWithTime = points.filter(p => p.time);
        if (pointsWithTime.length >= 2) {
            const duration = (pointsWithTime[pointsWithTime.length - 1].time.getTime() - pointsWithTime[0].time.getTime()) / (1000 * 60 * 60); // hours
            const durationScore = Math.min(duration / 2, 5); // Max 5 points for 10+ hours
            score += durationScore;
            factors.duration = { score: durationScore, value: duration };
        }

        // Determine difficulty level
        let level;
        if (score <= 5) level = 'Easy';
        else if (score <= 12) level = 'Moderate';
        else if (score <= 20) level = 'Hard';
        else level = 'Very Hard';

        return {
            level,
            score: Math.round(score * 10) / 10,
            factors
        };
    }

    calculateSteepnessScore(points) {
        const pointsWithElevation = points.filter(p => p.elevation !== null);
        if (pointsWithElevation.length < 2) return 0;

        let steepSections = 0;
        let totalSections = 0;

        for (let i = 1; i < pointsWithElevation.length; i++) {
            const prev = pointsWithElevation[i - 1];
            const curr = pointsWithElevation[i];

            const distance = this.calculateDistance(
                prev.latitude, prev.longitude,
                curr.latitude, curr.longitude
            );

            const elevationChange = Math.abs(curr.elevation - prev.elevation);

            if (distance > 0) {
                const grade = (elevationChange / distance) * 100; // Percentage grade
                totalSections++;

                if (grade > 15) { // Steep sections (>15% grade)
                    steepSections++;
                }
            }
        }

        return totalSections > 0 ? (steepSections / totalSections) * 5 : 0; // Max 5 points for all steep
    }

    analyzeSegments(points) {
        if (points.length < 10) {
            return { segments: [], hasSegmentData: false };
        }

        const segmentSize = Math.max(Math.floor(points.length / 10), 10); // At least 10 segments
        const segments = [];

        for (let i = 0; i < points.length; i += segmentSize) {
            const segmentPoints = points.slice(i, Math.min(i + segmentSize, points.length));
            const segment = this.analyzeSegment(segmentPoints, i);
            segments.push(segment);
        }

        return {
            segments,
            hasSegmentData: true,
            segmentCount: segments.length
        };
    }

    analyzeSegment(points, startIndex) {
        const segment = {
            startIndex,
            pointCount: points.length,
            distance: 0,
            elevationChange: 0,
            difficulty: 'Unknown'
        };

        // Calculate segment distance
        for (let i = 1; i < points.length; i++) {
            segment.distance += this.calculateDistance(
                points[i - 1].latitude, points[i - 1].longitude,
                points[i].latitude, points[i].longitude
            );
        }

        // Calculate elevation change
        const pointsWithElevation = points.filter(p => p.elevation !== null);
        if (pointsWithElevation.length >= 2) {
            const startElevation = pointsWithElevation[0].elevation;
            const endElevation = pointsWithElevation[pointsWithElevation.length - 1].elevation;
            segment.elevationChange = endElevation - startElevation;

            // Simple difficulty based on elevation change and distance
            const grade = Math.abs(segment.elevationChange) / segment.distance * 100;
            if (grade < 5) segment.difficulty = 'Easy';
            else if (grade < 15) segment.difficulty = 'Moderate';
            else segment.difficulty = 'Hard';
        }

        return segment;
    }

    generateChartData(points) {
        if (points.length === 0) {
            return { elevation: [], speed: [], hasData: false };
        }

        const chartData = {
            elevation: [],
            speed: [],
            hasData: true
        };

        let cumulativeDistance = 0;

        for (let i = 0; i < points.length; i++) {
            const point = points[i];

            if (i > 0) {
                cumulativeDistance += this.calculateDistance(
                    points[i - 1].latitude, points[i - 1].longitude,
                    point.latitude, point.longitude
                );
            }

            // Elevation data
            if (point.elevation !== null) {
                chartData.elevation.push({
                    x: cumulativeDistance / 1000, // km
                    y: point.elevation
                });
            }

            // Speed data (if time is available)
            if (i > 0 && point.time && points[i - 1].time) {
                const distance = this.calculateDistance(
                    points[i - 1].latitude, points[i - 1].longitude,
                    point.latitude, point.longitude
                );
                const timeDiff = (point.time.getTime() - points[i - 1].time.getTime()) / 1000; // seconds

                if (timeDiff > 0) {
                    const speed = (distance / timeDiff) * 3.6; // km/h
                    chartData.speed.push({
                        x: cumulativeDistance / 1000, // km
                        y: speed
                    });
                }
            }
        }

        return chartData;
    }

    generateElevationProfile(points) {
        const profile = [];
        let cumulativeDistance = 0;

        for (let i = 0; i < points.length; i++) {
            if (i > 0) {
                cumulativeDistance += this.calculateDistance(
                    points[i - 1].latitude, points[i - 1].longitude,
                    points[i].latitude, points[i].longitude
                );
            }

            profile.push({
                distance: cumulativeDistance / 1000, // km
                elevation: points[i].elevation
            });
        }

        return profile;
    }

    generateSummary(analysis) {
        const summary = {
            title: '',
            description: '',
            highlights: [],
            recommendations: []
        };

        // Generate title
        summary.title = `${analysis.difficulty.level} ${(analysis.basic.totalDistance / 1000).toFixed(1)}km Hike`;

        // Generate description
        const parts = [];
        parts.push(`${(analysis.basic.totalDistance / 1000).toFixed(1)}km distance`);

        if (analysis.elevation.hasElevationData) {
            parts.push(`${analysis.elevation.totalGain}m elevation gain`);
        }

        if (analysis.basic.duration) {
            const hours = Math.floor(analysis.basic.duration / (1000 * 60 * 60));
            const minutes = Math.floor((analysis.basic.duration % (1000 * 60 * 60)) / (1000 * 60));
            parts.push(`${hours}h ${minutes}m duration`);
        }

        summary.description = parts.join(', ');

        // Generate highlights
        if (analysis.elevation.maxElevation) {
            summary.highlights.push(`Peak elevation: ${analysis.elevation.maxElevation}m`);
        }

        if (analysis.speed.hasSpeedData && analysis.speed.averageMovingSpeed) {
            summary.highlights.push(`Average pace: ${analysis.speed.averageMovingSpeed} km/h`);
        }

        if (analysis.difficulty.score > 15) {
            summary.highlights.push('Challenging terrain with steep sections');
        }

        // Generate recommendations
        if (analysis.difficulty.level === 'Easy') {
            summary.recommendations.push('Good for beginners and families');
        } else if (analysis.difficulty.level === 'Moderate') {
            summary.recommendations.push('Suitable for regular hikers');
        } else {
            summary.recommendations.push('Recommended for experienced hikers');
        }

        if (analysis.elevation.totalGain > 500) {
            summary.recommendations.push('Bring plenty of water and snacks');
        }

        if (analysis.basic.duration && analysis.basic.duration > 6 * 60 * 60 * 1000) {
            summary.recommendations.push('Consider starting early in the day');
        }

        return summary;
    }

    smoothElevationData(elevations) {
        if (elevations.length <= this.smoothingWindow) {
            return [...elevations];
        }

        const smoothed = [];
        const halfWindow = Math.floor(this.smoothingWindow / 2);

        for (let i = 0; i < elevations.length; i++) {
            const start = Math.max(0, i - halfWindow);
            const end = Math.min(elevations.length, i + halfWindow + 1);
            const window = elevations.slice(start, end);
            const average = window.reduce((a, b) => a + b) / window.length;
            smoothed.push(average);
        }

        return smoothed;
    }

    calculateDistance(lat1, lon1, lat2, lon2) {
        // Haversine formula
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

    getEmptyAnalysis() {
        return {
            basic: { totalPoints: 0, totalDistance: 0, duration: null, bounds: null },
            elevation: { hasElevationData: false, totalGain: 0, totalLoss: 0 },
            speed: { hasSpeedData: false },
            difficulty: { level: 'Unknown', score: 0, factors: {} },
            segments: { segments: [], hasSegmentData: false },
            chartData: { elevation: [], speed: [], hasData: false },
            summary: { title: 'No Data', description: 'No track data available', highlights: [], recommendations: [] }
        };
    }

    // Utility method to format duration
    static formatDuration(milliseconds) {
        if (!milliseconds) return 'Unknown';

        const hours = Math.floor(milliseconds / (1000 * 60 * 60));
        const minutes = Math.floor((milliseconds % (1000 * 60 * 60)) / (1000 * 60));

        if (hours > 0) {
            return `${hours}h ${minutes}m`;
        } else {
            return `${minutes}m`;
        }
    }

    // Utility method to format distance
    static formatDistance(meters) {
        if (meters < 1000) {
            return `${Math.round(meters)}m`;
        } else {
            return `${(meters / 1000).toFixed(1)}km`;
        }
    }
}