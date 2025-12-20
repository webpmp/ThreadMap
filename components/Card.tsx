
import React, { useRef, useState, useEffect } from 'react';
import { CharacterCard, AnchorPos, CustomField, ThemeType, FieldLabels, Connection } from '../types';
import { RotateCcw, Image as ImageIcon, Save, Trash2, AlertTriangle, BrainCircuit, Loader2, Plus, X, User, Upload, Link, Pencil, Check } from 'lucide-react';
import { CARD_DIMENSIONS, getTagHighlightStyles } from '../constants';

interface CardProps {
  card: CharacterCard;
  connections: Connection[];
  theme: ThemeType;
  activeGroupTags: string[];
  globalLabels: FieldLabels;
  onLabelUpdate: (labels: FieldLabels) => void;
  isSelected: boolean;
  isFocused?: boolean;
  onUpdate: (id: string, updates: Partial<CharacterCard>) => void;
  onDelete: (id: string) => void;
  onGenerate: (name: string) => Promise<Partial<CharacterCard>>;
  onMouseDown: (e: React.MouseEvent, id: string) => void;
  onDoubleClick: (id: string) => void;
  onConnectStart: (id: string, anchor: AnchorPos) => void;
  onConnectEnd: (id: string, anchor: AnchorPos) => void;
  onClose?: () => void;
  scale?: number;
}

const EditableLabel = ({ 
    value, 
    defaultText, 
    onChange, 
    isChalkboard 
}: { 
    value: string; 
    defaultText: string; 
    onChange: (val: string) => void; 
    isChalkboard: boolean;
}) => {
    const [isEditing, setIsEditing] = useState(false);
    const [text, setText] = useState(value || defaultText);
    const inputRef = useRef<HTMLInputElement>(null);

    useEffect(() => {
        setText(value || defaultText);
    }, [value, defaultText]);

    useEffect(() => {
        if (isEditing && inputRef.current) {
            inputRef.current.focus();
        }
    }, [isEditing]);

    const handleSave = () => {
        setIsEditing(false);
        onChange(text);
    };

    const handleKeyDown = (e: React.KeyboardEvent) => {
        if (e.key === 'Enter') {
            handleSave();
        }
    };

    if (isEditing) {
        return (
            <div className="flex items-center gap-2 mb-1 h-5 w-full">
                <input
                    ref={inputRef}
                    value={text}
                    onChange={(e) => setText(e.target.value)}
                    onBlur={handleSave}
                    onKeyDown={handleKeyDown}
                    className={`text-xs font-bold uppercase w-full bg-transparent border-b outline-none ${
                        isChalkboard ? 'border-blue-400 text-blue-300' : 'border-blue-500 text-blue-600'
                    }`}
                />
                 <button onMouseDown={(e) => e.preventDefault()} onClick={handleSave} className="text-blue-500 hover:text-blue-700 flex-shrink-0">
                    <Check size={12} />
                 </button>
            </div>
        );
    }

    return (
        <div 
            className="flex items-center gap-2 mb-1 h-5 group/label cursor-pointer w-full"
            onClick={() => setIsEditing(true)}
            title="Click to edit label"
        >
            <span className={`text-xs font-semibold opacity-70 uppercase truncate ${
                isChalkboard ? 'text-gray-400' : 'text-gray-500'
            }`}>
                {text}
            </span>
            <Pencil 
                size={10} 
                className={`opacity-0 group-hover/label:opacity-100 transition-opacity flex-shrink-0 ${
                    isChalkboard ? 'text-gray-500' : 'text-gray-400'
                }`} 
            />
        </div>
    );
};

const Card: React.FC<CardProps> = ({ 
  card, 
  connections,
  theme,
  activeGroupTags,
  globalLabels,
  onLabelUpdate,
  isSelected, 
  isFocused = false,
  onUpdate, 
  onDelete,
  onGenerate,
  onMouseDown,
  onDoubleClick,
  onConnectStart,
  onConnectEnd,
  onClose
}) => {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [isHovered, setIsHovered] = useState(false);
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);
  const [isGenerating, setIsGenerating] = useState(false);
  const [imageError, setImageError] = useState(false);
  const [showImageMenu, setShowImageMenu] = useState(false);
  
  const [formData, setFormData] = useState<CharacterCard>(card);
  const [labelData, setLabelData] = useState<FieldLabels>(globalLabels);
  const [newTag, setNewTag] = useState('');

  const isWhiteboard = theme === ThemeType.WHITEBOARD;
  const isChalkboard = theme === ThemeType.CHALKBOARD;
  const invisiblePins = isWhiteboard || isChalkboard;

  const hasImage = !!card.imageUrl && !imageError;
  const hasCustomFields = card.customFields && card.customFields.length > 0;

  useEffect(() => {
    if (card.isFlipped) {
      setFormData(card);
    }
  }, [card.isFlipped, card.id]); 

  useEffect(() => {
     if (!card.isFlipped) {
         setLabelData(globalLabels);
     }
  }, [globalLabels, card.isFlipped]);
  
  useEffect(() => {
    setImageError(false);
  }, [card.imageUrl]);

  const handleFlip = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (!card.isFlipped) {
       onUpdate(card.id, { isFlipped: true });
       setLabelData(globalLabels);
    } else {
       handleCancel();
    }
  };

  const handleSave = () => {
    const updates: Partial<CharacterCard> = { 
      ...formData, 
      isFlipped: false 
    };
    onUpdate(card.id, updates);
    onLabelUpdate(labelData);
    if (onClose) onClose();
  };

  const handleCancel = () => {
    onUpdate(card.id, { isFlipped: false });
    setFormData(card);
    setLabelData(globalLabels);
    setShowDeleteConfirm(false);
    setShowImageMenu(false);
    if (onClose) onClose();
  };

  const handleDelete = () => {
    onDelete(card.id);
    if (onClose) onClose();
  }

  const handleAiGeneration = async () => {
    if (!formData.name) return;
    setIsGenerating(true);
    try {
      const data = await onGenerate(formData.name);
      if (data) {
        setFormData(prev => ({ ...prev, ...data }));
      }
    } catch (e) {
      console.error(e);
    } finally {
      setIsGenerating(false);
    }
  };

  const handleImageUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      const reader = new FileReader();
      reader.onloadend = () => {
        setFormData(prev => ({ ...prev, imageUrl: reader.result as string }));
      };
      reader.readAsDataURL(file);
    }
  };

  const handleChange = (field: keyof CharacterCard, value: any) => {
    setFormData(prev => ({ ...prev, [field]: value }));
  };

  const handleLabelChange = (field: keyof FieldLabels, value: string) => {
    setLabelData(prev => ({
        ...prev,
        [field]: value
    }));
  };

  const addTag = () => {
    const trimmed = newTag.trim();
    if (trimmed && !formData.tags?.includes(trimmed)) {
      setFormData(prev => ({ 
        ...prev, 
        tags: [...(prev.tags || []), trimmed] 
      }));
      setNewTag('');
    }
  };

  const removeTag = (tagToRemove: string) => {
    setFormData(prev => ({
      ...prev,
      tags: prev.tags?.filter(t => t !== tagToRemove) || []
    }));
  };

  const addCustomField = () => {
    const newField: CustomField = {
      id: `field-${Date.now()}`,
      label: 'New Field',
      value: ''
    };
    setFormData(prev => ({
      ...prev,
      customFields: [...(prev.customFields || []), newField]
    }));
  };

  const updateCustomField = (id: string, key: 'label' | 'value', val: string) => {
    setFormData(prev => ({
      ...prev,
      customFields: prev.customFields?.map(f => f.id === id ? { ...f, [key]: val } : f) || []
    }));
  };

  const removeCustomField = (id: string) => {
    setFormData(prev => ({
      ...prev,
      customFields: prev.customFields?.filter(f => f.id !== id) || []
    }));
  };

  const stopPropagation = (e: React.MouseEvent | React.TouchEvent) => {
    e.stopPropagation();
  };

  // Enhanced z-index for flipped cards to ensure they are on top of labels (z-800) and other elements
  const zIndex = 10 + card.importance + (isSelected ? 50 : 0) + (isHovered ? 20 : 0) + (card.isFlipped ? 2000 : 0) + (isFocused ? 1000 : 0);

  const baseWidth = card.isFlipped ? CARD_DIMENSIONS.BACK.width : (isWhiteboard ? CARD_DIMENSIONS.WHITEBOARD.width : CARD_DIMENSIONS.FRONT.width);
  const baseHeight = card.isFlipped ? CARD_DIMENSIONS.BACK.height : (isWhiteboard ? CARD_DIMENSIONS.WHITEBOARD.height : CARD_DIMENSIONS.FRONT.height);
  
  let width = baseWidth;
  let height = (!card.isFlipped && !card.imageUrl) ? baseHeight * 0.6 : baseHeight;
  
  if (isFocused && !card.isFlipped) {
      width = 1000;
      height = CARD_DIMENSIONS.FRONT.height;
  }

  const hasTopConnection = connections.some(c => (c.fromId === card.id && c.fromAnchor === 'top') || (c.toId === card.id && c.toAnchor === 'top'));
  const hasBottomConnection = connections.some(c => (c.fromId === card.id && c.fromAnchor === 'bottom') || (c.toId === card.id && c.toAnchor === 'bottom'));
  
  const selectionRed = '#ef4444'; // Red for pins as requested

  const chalkStyle = isChalkboard ? {
      borderRadius: '255px 15px 225px 15px / 15px 225px 15px 255px',
      border: '4px solid rgba(255, 255, 255, 0.9)', 
  } : {};

  const getContainerClass = () => {
    if (isWhiteboard) return 'bg-yellow-200 shadow-md';
    if (isChalkboard) return 'bg-[#222] shadow-lg';
    return 'bg-white border-4 border-gray-200 shadow-card rounded-lg';
  };

  const getTextColor = () => {
    if (isWhiteboard) return 'text-gray-800 font-sans';
    if (isChalkboard) return 'text-white font-sans';
    return 'text-gray-900';
  };
  
  const getSubTextColor = () => {
     if (isWhiteboard) return 'text-gray-600 font-bold';
     if (isChalkboard) return 'text-gray-300 font-bold';
     return 'text-gray-500';
  };

  const getDescriptionColor = () => {
      if (isWhiteboard) return 'text-gray-700 font-medium';
      if (isChalkboard) return 'text-gray-200 font-medium';
      return 'text-gray-700';
  };

  const backFaceBg = isChalkboard ? 'bg-[#222] border-gray-700 text-white' : 'bg-white border-gray-100 text-gray-900';
  const inputBg = isChalkboard ? 'bg-[#333] border-gray-600 text-white placeholder-gray-500 focus:border-white' : 'bg-white border-gray-300 text-gray-900 focus:border-blue-500';

  const getBoxShadow = () => {
    if (isFocused) {
        const focusColor = card.pinColor || selectionRed;
        return `0 0 0 6px ${focusColor}80, 0 20px 50px rgba(0,0,0,0.5)`;
    }
    if (isSelected) {
        // Selection is now always the standard red
        return `0 0 0 4px ${selectionRed}40`;
    }
    if (isWhiteboard) return '2px 2px 8px rgba(0,0,0,0.15)';
    if (isChalkboard) return '0 0 6px rgba(255,255,255,0.3), inset 0 0 20px rgba(0,0,0,0.5)';
    return undefined;
  };

  return (
    <div
      className="absolute group perspective-1000 select-none"
      style={{
        left: card.position.x,
        top: card.position.y,
        zIndex: zIndex,
        width: `${width}px`,
        height: `${height}px`,
        transition: 'transform 0.1s ease-out, box-shadow 0.2s ease, top 0.6s cubic-bezier(0.22, 1, 0.36, 1), width 0.3s ease, height 0.3s ease',
      }}
      onMouseEnter={() => setIsHovered(true)}
      onMouseLeave={() => setIsHovered(false)}
      onMouseDown={(e) => onMouseDown(e, card.id)}
      onDoubleClick={(e) => { e.stopPropagation(); onDoubleClick(card.id); }}
    >
      <div 
        className={`relative w-full h-full duration-500 transform-style-3d ${card.isFlipped ? 'rotate-y-180' : ''}`}
      >
        {!isFocused && !card.isFlipped && card.customFields?.map((field, index) => {
             if (index > 4) return null;
             const rotation = (index + 1) * 2.5;
             const offset = (index + 1) * 5;
             return (
               <div 
                 key={field.id || index} 
                 className={`absolute inset-0 backface-hidden ${getContainerClass()}`}
                 style={{
                    zIndex: -(index + 1),
                    transform: `rotate(${rotation}deg) translate(${offset}px, ${offset}px)`,
                    borderColor: invisiblePins ? 'transparent' : '#e5e7eb', 
                    backgroundColor: isWhiteboard ? '#fde047' : (isChalkboard ? '#333' : '#f9fafb'), 
                    boxShadow: isWhiteboard ? 'none' : '0 2px 4px -1px rgba(0, 0, 0, 0.1)', 
                    ...chalkStyle
                 }}
               />
             );
        })}

        {!card.isFlipped && (
          <div 
            className={`absolute -top-6 left-1/2 -translate-x-1/2 w-10 h-10 z-50 flex items-center justify-center cursor-crosshair backface-hidden group/pin hover:scale-125 transition-transform ${invisiblePins ? 'opacity-0' : ''}`}
            onMouseDown={(e) => { e.stopPropagation(); onConnectStart(card.id, 'top'); }}
            onMouseUp={(e) => { e.stopPropagation(); onConnectEnd(card.id, 'top'); }}
            title="Drag from here (Top Pin)"
          >
            <div 
                className={`${hasTopConnection ? 'w-[26px] h-[26px]' : 'w-[20px] h-[20px]'} rounded-full shadow-[0_1px_2px_rgba(0,0,0,0.3)] border border-black/10 relative transition-all duration-300`}
                style={{ backgroundColor: selectionRed }}
            >
              <div className={`absolute top-[20%] right-[20%] ${hasTopConnection ? 'w-1.5 h-1.5' : 'w-1 h-1'} bg-white/50 rounded-full`} />
            </div>
          </div>
        )}

        {!card.isFlipped && (
          <div 
            className={`absolute -bottom-6 left-1/2 -translate-x-1/2 w-10 h-10 z-50 flex items-center justify-center cursor-crosshair backface-hidden group/pin hover:scale-125 transition-transform ${invisiblePins ? 'opacity-0' : ''}`}
            onMouseDown={(e) => { e.stopPropagation(); onConnectStart(card.id, 'bottom'); }}
            onMouseUp={(e) => { e.stopPropagation(); onConnectEnd(card.id, 'bottom'); }}
            title="Drag from here (Bottom Anchor)"
          >
            <div 
                className={`${hasBottomConnection ? 'w-[26px] h-[26px]' : 'w-[20px] h-[20px]'} rounded-full shadow-sm border border-black/10 transition-all duration-300`}
                style={{ backgroundColor: selectionRed }}
            />
          </div>
        )}

        <div 
          className={`absolute w-full h-full backface-hidden flex ${isFocused && !card.isFlipped ? 'flex-row' : 'flex-col'} overflow-hidden transition-all duration-300 ${getContainerClass()}`}
          style={{ 
            // Fixed selectionRed for the border when selected
            borderColor: (!invisiblePins && isSelected) ? selectionRed : (invisiblePins ? 'transparent' : (card.pinColor || '#e5e7eb')),
            backgroundColor: isWhiteboard ? '#fef08a' : (isChalkboard ? '#222' : undefined),
            boxShadow: getBoxShadow(),
            width: '100%', 
            height: '100%',
            ...chalkStyle
          }}
          onDoubleClick={(e) => { e.stopPropagation(); onDoubleClick(card.id); }}
        >
          {hasImage && (
            <div className={`relative transition-colors flex-none
                ${isFocused && !card.isFlipped 
                    ? `w-5/12 h-full ${isWhiteboard ? 'border-r border-black/5' : (isChalkboard ? 'border-r-4 border-white/90' : 'border-r-2 border-dashed border-gray-300')}` 
                    : `h-[40%] w-full ${isWhiteboard ? 'border-b border-black/5' : (isChalkboard ? 'border-b-[3px] border-white/90' : 'border-b-2 border-dashed border-gray-300')}`
                }
                ${isWhiteboard ? 'bg-yellow-200' : ''}
                ${isChalkboard ? 'bg-[#222]' : ''}
                ${!isWhiteboard && !isChalkboard ? 'bg-gray-100 group-hover:bg-gray-200' : ''}
              `}
            >
                <img 
                  src={card.imageUrl} 
                  alt={card.name} 
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover pointer-events-none"
                  onError={() => setImageError(true)}
                />
            </div>
          )}
          
           <div className="absolute top-2 right-2 flex gap-1 z-20">
             <button 
              onClick={handleFlip}
              className={`p-1.5 rounded-full shadow transition-all hover:scale-110
                 ${isChalkboard ? 'bg-gray-800 text-gray-200 hover:bg-gray-700' : 'bg-white/90 text-blue-600 hover:bg-blue-50'}
              `}
              title="Edit Details"
            >
              <Pencil size={18} />
            </button>
          </div>

          <div className={`p-5 flex-1 flex flex-col relative ${isWhiteboard ? 'font-sans' : (isChalkboard ? 'font-sans' : 'bg-white font-sans')} ${isFocused ? 'overflow-y-auto no-scrollbar' : 'overflow-hidden'}`}>
            <h3 className={`font-bold text-4xl leading-relaxed mb-4 line-clamp-2 ${getTextColor()}`}>{card.name || "Unknown"}</h3>
            <div className={`text-3xl leading-snug flex justify-between mb-6 gap-2 ${getSubTextColor()}`}>
              <span className="whitespace-nowrap">{card.sex || "?"} / {card.age || "?"}</span>
              <span className="truncate flex-1 text-right">{card.location || "Unknown"}</span>
            </div>
            
            <p className={`text-3xl leading-relaxed mb-4 ${getDescriptionColor()} ${isFocused ? '' : 'line-clamp-3'}`}>
              {card.description || "No details available."}
            </p>

            {(card.tags && card.tags.length > 0) && (
              <div className={`flex flex-wrap gap-2 pt-4 mb-4 flex-none 
                  ${isWhiteboard ? 'border-t border-black/10' : (isChalkboard ? 'border-t border-white/20' : 'border-t border-gray-100')}
                  `}>
                {card.tags.slice(0, isFocused ? undefined : 4).map(tag => {
                  const isHighlighted = activeGroupTags.includes(tag);
                  const highlightStyles = isHighlighted ? getTagHighlightStyles(tag) : null;
                  
                  return (
                    <span key={tag} 
                      className={`px-2.5 py-1 text-2xl uppercase tracking-wide rounded border transition-all
                        ${isHighlighted ? 'text-white font-black shadow-md scale-105' : 'font-bold'}
                        ${!isHighlighted && isWhiteboard ? 'bg-yellow-100 text-yellow-800 border-yellow-300' : ''}
                        ${!isHighlighted && isChalkboard ? 'bg-transparent text-white border-white' : ''}
                        ${!isHighlighted && !isWhiteboard && !isChalkboard ? 'bg-gray-100 text-gray-600 border-gray-200' : ''}
                        ${isFocused ? '' : 'truncate max-w-[150px]'}
                      `}
                      style={isHighlighted ? { backgroundColor: highlightStyles?.bg, borderColor: highlightStyles?.border } : {}}
                    >
                      {tag}
                    </span>
                  );
                })}
                {!isFocused && card.tags.length > 4 && <span className={`text-2xl ${isChalkboard ? 'text-gray-400' : 'text-gray-400'}`}>+{card.tags.length - 4}</span>}
              </div>
            )}

            {isFocused && hasCustomFields && (
                <div className={`mt-auto pt-4 border-t space-y-4 flex-none ${isChalkboard ? 'border-white/20' : 'border-black/10'}`}>
                {card.customFields.map(field => (
                    <div key={field.id} className="mb-2">
                        <h5 className={`text-sm font-bold opacity-70 uppercase tracking-wider mb-1 ${getTextColor()}`}>{field.label}</h5>
                        <p className={`text-2xl whitespace-pre-wrap ${getTextColor()}`}>{field.value}</p>
                    </div>
                ))}
                </div>
            )}
          </div>
        </div>

        <div 
          className={`absolute border-4 rounded-lg shadow-floating rotate-y-180 backface-hidden flex flex-row overflow-hidden font-sans ${backFaceBg}`}
          style={{ width: '100%', height: '100%' }}
          onMouseDown={stopPropagation}
        >
          {showDeleteConfirm && (
             <div className="absolute inset-0 z-50 bg-white/95 flex flex-col items-center justify-center p-6 text-center animate-in fade-in duration-200 text-gray-900">
                <div className="w-12 h-12 bg-red-100 rounded-full flex items-center justify-center mb-4 text-red-600">
                  <AlertTriangle size={24} />
                </div>
                <h4 className="font-bold text-lg mb-2">Delete Person?</h4>
                <p className="text-sm text-gray-500 mb-6">This action cannot be undone.</p>
                <div className="flex gap-3 w-full">
                   <button 
                      onClick={() => setShowDeleteConfirm(false)}
                      className="flex-1 py-2 px-4 border border-gray-300 rounded-md text-gray-700 font-medium hover:bg-gray-50 transition-colors"
                   >
                      Cancel
                   </button>
                   <button 
                      onClick={handleDelete}
                      className="flex-1 py-2 px-4 bg-red-600 rounded-md text-white font-medium hover:bg-red-700 transition-colors"
                   >
                      Delete
                   </button>
                </div>
             </div>
          )}

          <div className={`w-5/12 h-full flex flex-col relative border-r ${isChalkboard ? 'border-gray-700 bg-gray-800/30' : 'border-gray-100 bg-gray-50/50'}`}>
              <input 
                 type="file" 
                 ref={fileInputRef} 
                 onChange={handleImageUpload} 
                 accept="image/*" 
                 className="hidden" 
               />
               
              <div className="flex-1 flex flex-col justify-center items-center w-full relative">
                 <div 
                    onClick={() => setShowImageMenu(true)}
                    className={`relative w-full h-full overflow-hidden cursor-pointer group/image transition-all flex items-center justify-center ${
                        !formData.imageUrl ? 'p-6' : '' 
                    } ${
                        !formData.imageUrl ? (isChalkboard ? 'bg-gray-800' : 'bg-gray-100') : ''
                    }`}
                    title="Click to change photo"
                >
                    {formData.imageUrl && !imageError ? (
                        <>
                           <img 
                                src={formData.imageUrl} 
                                referrerPolicy="no-referrer"
                                className="w-full h-full object-cover" 
                                onError={() => setImageError(true)}
                            />
                            <div className="absolute inset-0 bg-black/0 group-hover/image:bg-black/20 flex items-center justify-center transition-colors">
                                <div className="bg-black/75 backdrop-blur-sm text-white px-4 py-2 rounded-full text-xs font-bold opacity-0 group-hover/image:opacity-100 transition-all transform scale-90 group-hover/image:scale-100 flex items-center gap-2 shadow-lg border border-white/20">
                                    <Pencil size={12} /> Change Photo
                                </div>
                            </div>
                        </>
                    ) : (
                         <div className={`flex flex-col items-center justify-center w-full h-full border-2 border-dashed rounded-lg ${isChalkboard ? 'border-gray-600 text-gray-500' : 'border-gray-300 text-gray-400'}`}>
                            <div className="bg-gray-200/50 p-3 rounded-full mb-2">
                                <ImageIcon size={32} className="opacity-70"/>
                            </div>
                            <span className="text-xs font-bold uppercase tracking-wider">Add Photo</span>
                         </div>
                    )}
                </div>

                {showImageMenu && (
                    <div className={`absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-64 shadow-2xl rounded-lg p-4 z-50 flex flex-col gap-3 animate-in fade-in zoom-in-95 duration-100 text-left border ring-1 ring-black/5 ${isChalkboard ? 'bg-[#222] border-gray-600' : 'bg-white border-gray-200'}`}>
                        <div className="flex justify-between items-center">
                            <h4 className={`text-xs font-bold tracking-wider ${isChalkboard ? 'text-gray-400' : 'text-gray-500'}`}>IMAGE SOURCE</h4>
                            <button onClick={(e) => { e.stopPropagation(); setShowImageMenu(false); }} className={`${isChalkboard ? 'text-gray-400 hover:text-gray-200' : 'text-gray-400 hover:text-gray-600'}`}><X size={12} /></button>
                        </div>
                        
                        <div>
                            <label className={`text-[10px] font-bold mb-1 flex items-center gap-1 ${isChalkboard ? 'text-gray-400' : 'text-gray-400'}`}>
                                <Link size={10} /> IMAGE URL
                            </label>
                            <input 
                            value={formData.imageUrl?.startsWith('data:') ? '' : formData.imageUrl}
                            onChange={(e) => handleChange('imageUrl', e.target.value)}
                            className={`w-full rounded px-2 py-1.5 text-xs outline-none border ${inputBg}`}
                            placeholder={formData.imageUrl?.startsWith('data:') ? 'Image uploaded' : 'https://example.com/image.jpg'}
                            autoFocus
                            />
                            {formData.imageUrl && (
                                 <button 
                                    onClick={() => handleChange('imageUrl', '')}
                                    className="text-[10px] text-red-500 hover:underline mt-1"
                                 >
                                    Clear Image
                                 </button>
                            )}
                        </div>

                        <div className="relative flex py-1 items-center">
                            <div className={`flex-grow border-t ${isChalkboard ? 'border-gray-600' : 'border-gray-100'}`}></div>
                            <span className={`flex-shrink-0 mx-2 text-[10px] font-bold ${isChalkboard ? 'text-gray-500' : 'text-gray-400'}`}>OR UPLOAD</span>
                            <div className={`flex-grow border-t ${isChalkboard ? 'border-gray-600' : 'border-gray-100'}`}></div>
                        </div>

                        <button 
                            onClick={(e) => {
                                e.stopPropagation();
                                fileInputRef.current?.click();
                                setShowImageMenu(false);
                            }}
                            className={`w-full py-2 border rounded text-xs font-bold flex items-center justify-center gap-2 transition-colors ${isChalkboard ? 'bg-[#333] hover:bg-[#444] border-gray-600 text-gray-200' : 'bg-gray-50 hover:bg-gray-100 border-gray-200 text-gray-700'}`}
                        >
                            <Upload size={14} /> Upload File
                        </button>
                    </div>
                )}
              </div>
          </div>

          <div className="flex-1 flex flex-col h-full p-6">
              <div className={`flex justify-between items-center mb-4 pb-2 border-b flex-none ${isChalkboard ? 'border-gray-700' : 'border-gray-100'}`}>
                <div className="flex gap-2 items-center">
                  <button 
                    onClick={handleAiGeneration}
                    disabled={isGenerating}
                    className={`text-xs font-bold flex items-center gap-1 px-2 py-1 rounded border ${isChalkboard ? 'text-purple-300 bg-purple-900/30 border-purple-800' : 'text-purple-600 bg-purple-50 border-purple-100'}`}
                    title="Generate details using AI"
                  >
                    {isGenerating ? <Loader2 size={12} className="animate-spin" /> : <BrainCircuit size={12} />}
                    Auto-Fill
                  </button>
                </div>
              </div>

              <div className="space-y-6 flex-1 overflow-y-auto pr-2 pb-4 scrollbar-thin">
                <div>
                  <EditableLabel 
                    value={labelData.name} 
                    defaultText="NAME" 
                    onChange={(val) => handleLabelChange('name', val)}
                    isChalkboard={isChalkboard}
                  />
                  <input 
                    value={formData.name} 
                    onChange={(e) => handleChange('name', e.target.value)}
                    className={`w-full rounded px-3 py-2 text-base font-bold ${inputBg} transition-colors outline-none border`}
                    placeholder="Character Name"
                  />
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div>
                      <EditableLabel 
                        value={labelData.age} 
                        defaultText="AGE" 
                        onChange={(val) => handleLabelChange('age', val)}
                        isChalkboard={isChalkboard}
                      />
                      <input 
                        value={formData.age} 
                        onChange={(e) => handleChange('age', e.target.value)}
                        className={`w-full rounded px-3 py-2 text-sm ${inputBg} transition-colors outline-none border`}
                      />
                  </div>
                  <div>
                      <EditableLabel 
                        value={labelData.sex} 
                        defaultText="SEX" 
                        onChange={(val) => handleLabelChange('sex', val)}
                        isChalkboard={isChalkboard}
                      />
                      <input 
                        value={formData.sex} 
                        onChange={(e) => handleChange('sex', e.target.value)}
                        className={`w-full rounded px-3 py-2 text-sm ${inputBg} transition-colors outline-none border`}
                      />
                  </div>
                </div>

                <div>
                  <EditableLabel 
                      value={labelData.location} 
                      defaultText="LOCATION" 
                      onChange={(val) => handleLabelChange('location', val)}
                      isChalkboard={isChalkboard}
                  />
                  <input 
                    value={formData.location} 
                    onChange={(e) => handleChange('location', e.target.value)}
                    className={`w-full rounded px-3 py-2 text-sm ${inputBg} transition-colors outline-none border`}
                  />
                </div>

                <div>
                  <EditableLabel 
                      value={labelData.description} 
                      defaultText="SHORT DESCRIPTION" 
                      onChange={(val) => handleLabelChange('description', val)}
                      isChalkboard={isChalkboard}
                  />
                  <textarea 
                    value={formData.description} 
                    onChange={(e) => handleChange('description', e.target.value)}
                    className={`w-full rounded px-3 py-2 text-sm h-24 resize-none ${inputBg} transition-colors outline-none border`}
                  />
                </div>
                
                <div>
                  <EditableLabel 
                      value={labelData.notes} 
                      defaultText="PRIVATE NOTES" 
                      onChange={(val) => handleLabelChange('notes', val)}
                      isChalkboard={isChalkboard}
                  />
                  <textarea 
                    value={formData.notes} 
                    onChange={(e) => handleChange('notes', e.target.value)}
                    className={`w-full rounded px-3 py-2 text-sm h-20 resize-none font-mono ${inputBg} transition-colors outline-none border`}
                    placeholder="Clues, secrets, plot points..."
                  />
                </div>

                <div>
                    <div className="flex justify-between items-center mb-1">
                      <div className="flex-1">
                          <EditableLabel 
                              value={labelData.importance} 
                              defaultText="IMPORTANCE" 
                              onChange={(val) => handleLabelChange('importance', val)}
                              isChalkboard={isChalkboard}
                          />
                      </div>
                      <span className="text-xs font-bold ml-2">{formData.importance}/10</span>
                    </div>
                    <input 
                      type="range" 
                      min="1" 
                      max="10" 
                      value={formData.importance} 
                      onChange={(e) => handleChange('importance', parseInt(e.target.value))}
                      className="w-full h-2 bg-gray-200 rounded-lg appearance-none cursor-pointer accent-blue-600"
                    />
                </div>

                <div>
                    <label className="block text-xs font-semibold mb-2 opacity-70">HIGHLIGHT COLOR</label>
                    <div className="flex flex-wrap gap-2">
                      {['#ef4444', '#f97316', '#f59e0b', '#10b981', '#3b82f6', '#8b5cf6', '#ec4899', '#000000', '#78716c'].map(color => (
                        <button
                          key={color}
                          onClick={() => handleChange('pinColor', color)}
                          className={`w-6 h-6 rounded-full border border-gray-300 shadow-sm transition-transform hover:scale-110 ${formData.pinColor === color ? 'ring-2 ring-offset-2 ring-blue-500' : ''}`}
                          style={{ backgroundColor: color }}
                        />
                      ))}
                    </div>
                </div>

                <div>
                  <div className="flex justify-between items-center mb-2">
                    <label className="block text-xs font-semibold opacity-70">CUSTOM FIELDS</label>
                    <button onClick={addCustomField} className="text-xs text-blue-500 font-medium hover:underline flex items-center gap-1">
                      <Plus size={12} /> Add Field
                    </button>
                  </div>
                  <div className="space-y-2">
                    {(formData.customFields || []).map((field) => (
                      <div key={field.id} className="flex gap-2">
                          <input 
                            value={field.label} 
                            onChange={(e) => updateCustomField(field.id, 'label', e.target.value)}
                            className={`w-1/3 rounded px-2 py-1 text-xs font-bold ${inputBg} transition-colors outline-none border`}
                            placeholder="Label"
                          />
                          <input 
                            value={field.value} 
                            onChange={(e) => updateCustomField(field.id, 'value', e.target.value)}
                            className={`flex-1 rounded px-2 py-1 text-xs ${inputBg} transition-colors outline-none border`}
                            placeholder="Value"
                          />
                          <button onClick={() => removeCustomField(field.id)} className="text-red-400 hover:text-red-600">
                            <X size={14} />
                          </button>
                      </div>
                    ))}
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold mb-2 opacity-70">TAGS</label>
                  <div className="flex flex-wrap gap-2 mb-2">
                      {(formData.tags || []).map(tag => (
                        <span key={tag} className="px-2 py-1 bg-gray-100 text-gray-700 rounded text-xs font-medium flex items-center gap-1 border border-gray-200">
                          {tag}
                          <button onClick={() => removeTag(tag)} className="text-gray-400 hover:text-red-500"><X size={12} /></button>
                        </span>
                      ))}
                  </div>
                  <div className="flex gap-2">
                      <input 
                        value={newTag}
                        onChange={(e) => setNewTag(e.target.value)}
                        onKeyDown={(e) => e.key === 'Enter' && addTag()}
                        className={`flex-1 rounded px-3 py-2 text-sm ${inputBg} transition-colors outline-none border`}
                        placeholder="Add tag..."
                      />
                      <button onClick={addTag} className="px-3 py-2 bg-gray-200 text-gray-700 rounded hover:bg-gray-300 font-medium text-sm">Add</button>
                  </div>
                </div>
              </div>

              <div className={`pt-4 border-t flex gap-3 flex-none ${isChalkboard ? 'border-gray-700' : 'border-gray-100'}`}>
                <button 
                    onClick={() => setShowDeleteConfirm(true)}
                    className="p-2 text-red-500 hover:bg-red-50 rounded transition-colors"
                    title="Delete"
                >
                    <Trash2 size={20} />
                </button>
                <div className="flex-1" />
                <button 
                    onClick={handleCancel}
                    className="px-4 py-2 text-gray-500 hover:bg-gray-100 rounded font-medium text-sm transition-colors"
                >
                    Cancel
                </button>
                <button 
                    onClick={handleSave}
                    className="px-6 py-2 bg-blue-600 text-white rounded shadow-sm hover:bg-blue-700 font-medium text-sm flex items-center gap-2 transition-colors"
                >
                    <Save size={16} /> Save Card
                </button>
              </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export { Card };
