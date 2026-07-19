import { useParams } from 'react-router';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import axios from 'axios';
import axiosClient from '../utils/axiosClient';
import '../App.css';

function AdminUpload() {
  const { problemId } = useParams();

  const [uploading, setUploading] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(0);
  const [uploadedVideo, setUploadedVideo] = useState(null);

  const {
    register,
    handleSubmit,
    watch,
    formState: { errors },
    reset,
    setError,
    clearErrors
  } = useForm();

  const selectedFile = watch('videoFile')?.[0];

  const onSubmit = async (data) => {
    const file = data.videoFile[0];

    setUploading(true);
    setUploadProgress(0);
    clearErrors();

    try {
      const signatureResponse = await axiosClient.get(`/video/create/${problemId}`);
      const { signature, timestamp, public_id, api_key, upload_url } = signatureResponse.data;

      const formData = new FormData();
      formData.append('file', file);
      formData.append('signature', signature);
      formData.append('timestamp', timestamp);
      formData.append('public_id', public_id);
      formData.append('api_key', api_key);

      const uploadResponse = await axios.post(upload_url, formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
        onUploadProgress: (progressEvent) => {
          const progress = Math.round((progressEvent.loaded * 100) / progressEvent.total);
          setUploadProgress(progress);
        },
      });

      const cloudinaryResult = uploadResponse.data;

      const metadataResponse = await axiosClient.post('/video/save', {
        problemId,
        cloudinaryPublicId: cloudinaryResult.public_id,
        secureUrl: cloudinaryResult.secure_url,
        duration: cloudinaryResult.duration,
      });

      setUploadedVideo(metadataResponse.data.videoSolution);
      reset();
    } catch (err) {
      console.error('Upload error:', err);
      setError('root', {
        type: 'manual',
        message: err.response?.data?.message || 'Upload failed. Please try again.'
      });
    } finally {
      setUploading(false);
      setUploadProgress(0);
    }
  };

  const formatFileSize = (bytes) => {
    if (bytes === 0) return '0 Bytes';
    const k = 1024;
    const sizes = ['Bytes', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
  };

  const formatDuration = (seconds) => {
    const mins = Math.floor(seconds / 60);
    const secs = Math.floor(seconds % 60);
    return `${mins}:${secs.toString().padStart(2, '0')}`;
  };

  return (
    <div className="cxa-root">
      <div className="cxa-upload-wrap">
        <div className="cxa-upload-card">
          <div className="cxa-upload-header">
            <h2 className="cxa-upload-title">// upload video solution</h2>
            <p className="cxa-upload-sub">Problem ID: {problemId}</p>
          </div>

          <form onSubmit={handleSubmit(onSubmit)} className="cxa-upload-form">
            {/* File Input */}
            <div className="cxa-form-group">
              <label className="cxa-form-label">Choose video file</label>
              <label className={`cxa-file-drop ${errors.videoFile ? 'cxa-file-drop-error' : ''} ${selectedFile ? 'cxa-file-drop-filled' : ''}`}>
                <input
                  type="file"
                  accept="video/*"
                  {...register('videoFile', {
                    required: 'Please select a video file',
                    validate: {
                      isVideo: (files) => {
                        if (!files || !files[0]) return 'Please select a video file';
                        return files[0].type.startsWith('video/') || 'Please select a valid video file';
                      },
                      fileSize: (files) => {
                        if (!files || !files[0]) return true;
                        const maxSize = 100 * 1024 * 1024;
                        return files[0].size <= maxSize || 'File size must be less than 100MB';
                      }
                    }
                  })}
                  className="cxa-file-input-hidden"
                  disabled={uploading}
                />
                <svg width="28" height="28" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                  <path d="M12 16V4M12 4l-4 4M12 4l4 4" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
                  <path d="M4 16v2a2 2 0 002 2h12a2 2 0 002-2v-2" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
                </svg>
                <span className="cxa-file-drop-text">
                  {selectedFile ? 'Change file' : 'Click to browse or drop a video'}
                </span>
              </label>
              {errors.videoFile && (
                <span className="cxa-form-error">{errors.videoFile.message}</span>
              )}
            </div>

            {/* Selected File Info */}
            {selectedFile && (
              <div className="cxa-file-info">
                <div className="cxa-file-info-icon">▶</div>
                <div className="cxa-file-info-text">
                  <div className="cxa-file-info-name">{selectedFile.name}</div>
                  <div className="cxa-file-info-size">{formatFileSize(selectedFile.size)}</div>
                </div>
              </div>
            )}

            {/* Upload Progress */}
            {uploading && (
              <div className="cxa-upload-progress-block">
                <div className="cxa-upload-progress-top">
                  <span>Uploading...</span>
                  <span>{uploadProgress}%</span>
                </div>
                <div className="cxa-stat-bar-track">
                  <div className="cxa-stat-bar-fill" style={{ width: `${uploadProgress}%` }}></div>
                </div>
              </div>
            )}

            {/* Error Message */}
            {errors.root && (
              <div className="cxa-alert cxa-alert-error">{errors.root.message}</div>
            )}

            {/* Success Message */}
            {uploadedVideo && (
              <div className="cxa-alert cxa-alert-success">
                <div className="cxa-alert-title">Upload Successful!</div>
                <div className="cxa-alert-line">Duration: {formatDuration(uploadedVideo.duration)}</div>
                <div className="cxa-alert-line">Uploaded: {new Date(uploadedVideo.uploadedAt).toLocaleString()}</div>
              </div>
            )}

            {/* Upload Button */}
            <button
              type="submit"
              disabled={uploading}
              className="cxa-upload-btn"
            >
              {uploading ? (
                <>
                  <span className="cxa-spinner"></span>
                  Uploading...
                </>
              ) : (
                'Upload Video'
              )}
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}

export default AdminUpload;