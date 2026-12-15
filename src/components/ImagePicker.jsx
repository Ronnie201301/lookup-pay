import { useRef, useState } from 'react';
import { Camera, X, Image as ImageIcon } from 'lucide-react';
import { validateImageFile } from '@/services/imageService';

/**
 * ImagePicker — tap to pick a photo from camera or gallery.
 *
 * Props:
 *   value       {string|null}  — current image URL or base64 preview
 *   onChange    {(file, previewUrl) => void}  — called when user picks an image
 *   onRemove    {() => void}   — called when user removes the image
 *   disabled    {boolean}
 *   size        {'sm'|'md'|'lg'}  — thumbnail size (default 'md')
 */
export default function ImagePicker({
  value,
  onChange,
  onRemove,
  disabled = false,
  size = 'md',
}) {
  const inputRef = useRef(null);
  const [error, setError] = useState('');

  const dimensions = {
    sm: 'w-16 h-16',
    md: 'w-24 h-24',
    lg: 'w-32 h-32',
  }[size] || 'w-24 h-24';

  const handleFileChange = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const err = validateImageFile(file);
    if (err) {
      setError(err);
      return;
    }
    setError('');

    // Generate a local preview URL immediately so the UI updates before upload
    const previewUrl = URL.createObjectURL(file);
    onChange(file, previewUrl);

    // Reset input so the same file can be picked again if needed
    e.target.value = '';
  };

  return (
    <div className="flex flex-col items-center gap-1">
      <div className={`relative ${dimensions} rounded-xl overflow-hidden border-2 border-dashed border-gray-300 bg-gray-50 flex items-center justify-center`}>
        {value ? (
          <>
            <img
              src={value}
              alt="Product"
              className="w-full h-full object-cover"
            />
            {!disabled && (
              <button
                type="button"
                onClick={(e) => { e.stopPropagation(); onRemove?.(); }}
                className="absolute top-0.5 right-0.5 bg-black/60 hover:bg-black/80 text-white rounded-full p-0.5"
                title="Remove image"
              >
                <X size={12} />
              </button>
            )}
          </>
        ) : (
          <button
            type="button"
            onClick={() => !disabled && inputRef.current?.click()}
            className="flex flex-col items-center justify-center w-full h-full text-gray-400 hover:text-gray-600 hover:bg-gray-100 transition-colors"
            disabled={disabled}
          >
            <ImageIcon size={size === 'sm' ? 18 : 24} />
            {size !== 'sm' && (
              <span className="text-xs mt-1">Add photo</span>
            )}
          </button>
        )}

        {/* Clicking the existing image also re-opens the picker */}
        {value && !disabled && (
          <button
            type="button"
            onClick={() => inputRef.current?.click()}
            className="absolute bottom-0.5 right-0.5 bg-blue-600 hover:bg-blue-700 text-white rounded-full p-1"
            title="Change image"
          >
            <Camera size={12} />
          </button>
        )}
      </div>

      {/* Hidden file input — accept camera on mobile */}
      <input
        ref={inputRef}
        type="file"
        accept="image/jpeg,image/jpg,image/png,image/webp"
        capture="environment"
        className="hidden"
        onChange={handleFileChange}
        disabled={disabled}
      />

      {error && (
        <p className="text-xs text-red-500 text-center max-w-[8rem]">{error}</p>
      )}
    </div>
  );
}
