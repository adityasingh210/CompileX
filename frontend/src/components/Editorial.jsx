import { useState, useRef, useEffect } from 'react';
import { Pause, Play, Video } from 'lucide-react';

const Editorial = ({ secureUrl, thumbnailUrl, duration }) => {
  const videoRef = useRef(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [videoDuration, setVideoDuration] = useState(duration || 0);
  const [isHovering, setIsHovering] = useState(false);

  const formatTime = (seconds) => {
    if (!seconds || Number.isNaN(seconds)) return '0:00';
    const mins = Math.floor(seconds / 60);
    const secs = Math.floor(seconds % 60);
    return `${mins}:${secs < 10 ? '0' : ''}${secs}`;
  };

  const togglePlayPause = () => {
    const video = videoRef.current;
    if (!video) return;
    if (isPlaying) {
      video.pause();
    } else {
      video.play();
    }
    setIsPlaying(!isPlaying);
  };

  useEffect(() => {
    const video = videoRef.current;
    if (!video) return;

    const handleTimeUpdate = () => setCurrentTime(video.currentTime);
    // duration prop can be missing/stale — trust the video element once metadata loads
    const handleLoadedMetadata = () => {
      if (video.duration && !Number.isNaN(video.duration)) {
        setVideoDuration(video.duration);
      }
    };
    const handleEnded = () => setIsPlaying(false);
    const handlePause = () => setIsPlaying(false);
    const handlePlay = () => setIsPlaying(true);

    video.addEventListener('timeupdate', handleTimeUpdate);
    video.addEventListener('loadedmetadata', handleLoadedMetadata);
    video.addEventListener('ended', handleEnded);
    video.addEventListener('pause', handlePause);
    video.addEventListener('play', handlePlay);

    return () => {
      video.removeEventListener('timeupdate', handleTimeUpdate);
      video.removeEventListener('loadedmetadata', handleLoadedMetadata);
      video.removeEventListener('ended', handleEnded);
      video.removeEventListener('pause', handlePause);
      video.removeEventListener('play', handlePlay);
    };
  }, [secureUrl]);

  if (!secureUrl) {
    return (
      <div className="cxa-editorial-empty">
        <Video size={22} />
        <span>// no editorial video available for this problem yet</span>
      </div>
    );
  }

  const progressPct = videoDuration ? (currentTime / videoDuration) * 100 : 0;

  return (
    <div
      className="cxa-editorial"
      onMouseEnter={() => setIsHovering(true)}
      onMouseLeave={() => setIsHovering(false)}
    >
      <video
        ref={videoRef}
        src={secureUrl}
        poster={thumbnailUrl}
        onClick={togglePlayPause}
        className="cxa-editorial-video"
      />

      {!isPlaying && (
        <button
          className="cxa-editorial-center-btn"
          onClick={togglePlayPause}
          aria-label="Play"
        >
          <Play size={26} fill="currentColor" />
        </button>
      )}

      <div className={`cxa-editorial-controls ${isHovering || !isPlaying ? 'cxa-editorial-controls-visible' : ''}`}>
        <button
          onClick={togglePlayPause}
          className="cxa-editorial-playbtn"
          aria-label={isPlaying ? 'Pause' : 'Play'}
        >
          {isPlaying ? <Pause size={16} /> : <Play size={16} fill="currentColor" />}
        </button>

        <span className="cxa-editorial-time">{formatTime(currentTime)}</span>

        <input
          type="range"
          min="0"
          max={videoDuration || 0}
          step="0.1"
          value={currentTime}
          onChange={(e) => {
            const t = Number(e.target.value);
            if (videoRef.current) videoRef.current.currentTime = t;
            setCurrentTime(t);
          }}
          className="cxa-editorial-seek"
          style={{ '--cxa-seek-pct': `${progressPct}%` }}
          aria-label="Seek"
        />

        <span className="cxa-editorial-time">{formatTime(videoDuration)}</span>
      </div>
    </div>
  );
};

export default Editorial;