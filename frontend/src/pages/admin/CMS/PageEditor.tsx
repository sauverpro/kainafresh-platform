import { useState, useEffect } from 'react';
import { useParams } from 'react-router-dom';
import { apiGet, apiPut, apiPost } from '../../../api/client';
import DashboardSkeleton from '../../../components/skeletons/DashboardSkeleton';
import TeamManagement from '../Team/TeamManagement';
import PartnerManagement from '../Partners/PartnerManagement';

interface ApiResponse<T = unknown> {
  success?: boolean;
  message?: string;
  data?: T;
  [key: string]: unknown;
}
import { 
  Save, AlertCircle, Plus, Trash2, ChevronDown, ChevronUp, GripVertical, 
  CheckCircle2, Layout, FileText, List, MessageSquare, Image as ImageIcon,
  Leaf, Truck, ShieldCheck, Package, Users, Handshake
} from 'lucide-react';
import './PageEditor.css';

// Utility to convert camelCase to human readable labels
// Utility to convert camelCase to human readable labels
const formatLabel = (key: string) => {
  return key.replace(/([A-Z])/g, ' $1').replace(/^./, (str: string) => str.toUpperCase());
};

// Map of common icons used in KainaFresh for the Icon Picker
const IconMap: Record<string, React.ReactNode> = {
  Leaf: <Leaf size={18} />,
  Truck: <Truck size={18} />,
  ShieldCheck: <ShieldCheck size={18} />,
  Package: <Package size={18} />
};

interface ToastProps {
  message: string;
  type: 'success' | 'error';
  onClose: () => void;
}

function Toast({ message, type, onClose }: ToastProps) {
  useEffect(() => {
    const timer = setTimeout(onClose, 3000);
    return () => clearTimeout(timer);
  }, [onClose]);

  return (
    <div className={`cms-toast ${type}`}>
      {type === 'success' ? <CheckCircle2 size={20} /> : <AlertCircle size={20} />}
      <span>{message}</span>
    </div>
  );
}

interface DynamicFormProps<T extends Record<string, unknown> | unknown[] = Record<string, unknown> | unknown[]> {
  data: T;
  onChange: (updated: T) => void;
  parentPath?: string;
}

// A dynamic form renderer that iterates over JSON object keys
function DynamicForm<T extends Record<string, unknown> | unknown[]>({ data, onChange, parentPath = '' }: DynamicFormProps<T>) {
  const [expandedItems, setExpandedItems] = useState<Record<string, boolean>>({});

  const toggleAccordion = (path: string, index: number) => {
    const key = `${path}-${index}`;
    setExpandedItems(prev => ({ ...prev, [key]: !prev[key] }));
  };

  const handleChange = (key: string | number, value: unknown) => {
    if (Array.isArray(data)) {
      const newArr = [...data];
      newArr[Number(key)] = value;
      onChange(newArr as T);
      return;
    }
    onChange({ ...(data as Record<string, unknown>), [key]: value } as T);
  };

  const renderField = (key: string, value: unknown, path: string) => {
    const label = formatLabel(key);
    
    // Arrays (e.g. stats, faqs, valueProps)
    if (Array.isArray(value)) {
      return (
        <div key={path} className="cms-field-group array-group">
          <label className="cms-label">
            <List size={18} color="#9CA3AF" /> {label}
          </label>
          
          {value.length === 0 ? (
            <div className="cms-empty-state">
              <FileText size={48} />
              <h3>No items added yet</h3>
              <p>Add the first item to this list to display it on your website.</p>
            </div>
          ) : (
            <div className="cms-array-items">
              {value.map((item, index) => {
                const accordionKey = `${path}-${index}`;
                const isExpanded = expandedItems[accordionKey] !== false; // Default expanded initially for empty, or just default true
                
                const itemObj = (typeof item === 'object' && item !== null ? item : {}) as Record<string, unknown>;
                // Try to find a title for the accordion header
                const itemTitle = (itemObj.title || itemObj.heading || itemObj.question || itemObj.name || itemObj.value || `Item ${index + 1}`) as string;

                return (
                  <div key={accordionKey} className="cms-accordion-item">
                    <div className="cms-accordion-header" onClick={() => toggleAccordion(path, index)}>
                      <div className="cms-accordion-header-left">
                        <span className="cms-accordion-drag"><GripVertical size={16} /></span>
                        <span className="cms-accordion-title">{itemTitle}</span>
                      </div>
                      <div className="cms-accordion-header-right">
                        <button 
                          type="button" 
                          className="btn-icon btn-danger"
                          onClick={(e) => {
                            e.stopPropagation();
                            const newArr = [...value];
                            newArr.splice(index, 1);
                            handleChange(key, newArr);
                          }}
                          title="Remove item"
                        >
                          <Trash2 size={16} />
                        </button>
                        <span className="btn-icon text-muted">
                          {isExpanded ? <ChevronUp size={20} /> : <ChevronDown size={20} />}
                        </span>
                      </div>
                    </div>
                    
                    {isExpanded && (
                      <div className="cms-accordion-body">
                        <DynamicForm 
                          data={itemObj} 
                          parentPath={accordionKey}
                          onChange={(updatedItem) => {
                            const newArr = [...value];
                            newArr[index] = updatedItem;
                            handleChange(key, newArr);
                          }} 
                        />
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
          
          <button 
            type="button" 
            className="btn-add-item"
            onClick={() => {
              // Determine template from the first item if exists, or smart defaults for team/partners
              const firstItem = value[0] as Record<string, unknown> | undefined;
              let template: Record<string, string> = { text: '' };
              
              if (value.length > 0 && firstItem && typeof firstItem === 'object') {
                template = Object.keys(firstItem).reduce((acc: Record<string, string>, k: string) => ({ ...acc, [k]: '' }), {});
              } else if (key === 'members' || path.includes('team') || path.includes('member')) {
                template = { name: '', role: '', initials: '', email: '', phone_number: '' };
              } else if (key === 'partners' || path.includes('partner')) {
                template = { partner_name: '', partner_logo: '', partner_link: '' };
              }
              
              handleChange(key, [...value, template]);
              // Auto-expand the new item
              setExpandedItems(prev => ({ ...prev, [`${path}-${value.length}`]: true }));
            }}
          >
            <Plus size={18} /> Add {label}
          </button>
        </div>
      );
    }

    // Objects (e.g. primaryCta: { label, to })
    if (typeof value === 'object' && value !== null) {
      return (
        <div key={path} className="cms-field-group object-group">
          <label className="cms-label">{label}</label>
          <div className="cms-nested-object">
            <DynamicForm 
              data={value as Record<string, unknown>} 
              parentPath={path}
              onChange={(updatedObj) => handleChange(key, updatedObj)} 
            />
          </div>
        </div>
      );
    }

    // Primitive fields (strings, numbers)
    return (
      <div key={path} className="cms-field-group">
        <label className="cms-label">{label}</label>
        
        {/* Visual Icon Picker if field is named 'iconName' */}
        {key === 'iconName' ? (
          <div className="icon-preview-field">
            <span className="icon-preview">
              {IconMap[value as keyof typeof IconMap] || <ImageIcon size={18} />}
            </span>
            <select
              className="cms-input has-icon"
              value={(value as string) || ''}
              onChange={(e) => handleChange(key, e.target.value)}
            >
              <option value="">Select an icon...</option>
              <option value="Leaf">Leaf (Organics)</option>
              <option value="Truck">Truck (Delivery)</option>
              <option value="ShieldCheck">Shield Check (Quality)</option>
              <option value="Package">Package (Bulk/Wholesale)</option>
            </select>
          </div>
        ) : typeof value === 'string' && value.length > 50 ? (
          <textarea 
            className="cms-input cms-textarea" 
            value={value as string} 
            onChange={(e) => handleChange(key, e.target.value)} 
          />
        ) : (
          <input 
            type={typeof value === 'number' ? 'number' : 'text'}
            className="cms-input" 
            value={(value as string | number) ?? ''} 
            onChange={(e) => handleChange(key, e.target.value)} 
            placeholder={`Enter ${label.toLowerCase()}...`}
          />
        )}
      </div>
    );
  };

  return (
    <div className="cms-dynamic-form">
      {Object.entries(data).map(([k, v]) => {
        const fullPath = parentPath ? `${parentPath}.${k}` : k;
        return renderField(k, v, fullPath);
      })}
    </div>
  );
}

interface ActiveWorkspaceProps {
  section: CmsPageSection;
  pageId: number;
  onSaveSuccess: (type: 'success' | 'error', message: string, savedSection?: CmsPageSection) => void;
}

// Right Column: Workspace
function ActiveWorkspace({ section, pageId, onSaveSuccess }: ActiveWorkspaceProps) {
  const [contentData, setContentData] = useState(section.content || {});
  const [isSaving, setIsSaving] = useState(false);

  const handleSave = async () => {
    setIsSaving(true);
    try {
      let res: ApiResponse;
      if (typeof section.id === 'number' && section.id < 0) {
        res = await apiPost<ApiResponse>(`/api/pages/${pageId}/sections`, {
          type: section.type,
          title: section.title,
          content: contentData,
          position: section.position || 0,
          status: 'active'
        });
      } else {
        res = await apiPut<ApiResponse>(`/api/pages/${pageId}/sections/${section.id}`, {
          content: contentData,
          settings: section.settings || {}
        });
      }
      if (res.success) {
        const savedSec = (res.data as CmsPageSection) || undefined;
        onSaveSuccess('success', 'Changes saved successfully!', savedSec);
      } else {
        onSaveSuccess('error', (res.message as string) || 'Failed to save changes.');
      }
    } catch (err) {
      console.error(err);
      onSaveSuccess('error', 'Network error. Please try again.');
    } finally {
      setIsSaving(false);
    }
  };

  const initializeSchema = (type: string) => {
    if (type === 'about-team' || type === 'team') {
      setContentData({
        tag: 'The People Behind the Farm',
        heading: 'Meet Our Team',
        members: [
          { name: 'Jean-Pierre Uwimana', role: 'Founder & Farm Director', initials: 'JU', email: 'jp.uwimana@kainafresh.rw', phone_number: '+250 788 123 456' }
        ]
      });
    } else if (type === 'partners') {
      setContentData({
        tag: 'Strategic Collaborations',
        heading: 'Our Trusted Partners & Cooperatives',
        subheading: 'Collaborating with certified farm cooperatives, exporters, and agricultural leaders across Rwanda.',
        partners: [
          { partner_name: 'Musanze Organic Farmers Cooperative', partner_logo: '', partner_link: '#' }
        ]
      });
    } else {
      setContentData({
        heading: 'Section Title',
        description: 'Section description text...'
      });
    }
  };

  // The team section workspace is powered by the dedicated team member manager
  // (backs onto the /api/team table shown on the public About page).
  if (section.type === 'team' || section.type === 'about-team') {
    return (
      <div className="cms-workspace-card">
        <TeamManagement />
      </div>
    );
  }

  // The partners section workspace is powered by the dedicated partner manager
  // (backs onto the /api/partners table shown on every partners section).
  if (section.type === 'partners') {
    return (
      <div className="cms-workspace-card">
        <PartnerManagement />
      </div>
    );
  }

  return (
    <div className="cms-workspace-card">
      <div className="cms-workspace-header">
        <div className="cms-workspace-header-title">
          <h2>{section.title}</h2>
          <span className="cms-section-type-badge">
            <Layout size={14} /> {section.type}
          </span>
        </div>
        <div className="cms-workspace-actions">
            <button className="btn-save" onClick={handleSave} disabled={isSaving}>
              {isSaving ? 'Saving...' : <><Save size={18} /> Save Changes</>}
            </button>
        </div>
      </div>
      
      <div className="cms-workspace-body">
        {Object.keys(contentData).length > 0 ? (
          <DynamicForm<Record<string, unknown>> data={contentData} onChange={(updated) => setContentData(updated)} />
        ) : (
          <div className="cms-empty-state">
             <Layout size={48} />
             <h3>No Content Schema Yet</h3>
             <p>This section does not have editable content fields initialized in the database.</p>
             <button
               type="button"
               className="btn-add-item mt-4"
               onClick={() => initializeSchema(section.type)}
             >
               <Plus size={18} /> Initialize {section.type.replace('-', ' ')} Form Schema
             </button>
          </div>
        )}
      </div>
    </div>
  );
}

/**
 * ============================================================================
 * KainaFresh Organic Platform — Dynamic CMS Section & Page Editor
 * ============================================================================
 * 
 * Features:
 * 1. Dynamic recursive form builder generating inputs, textareas, accordions, and icon pickers.
 * 2. Real-time section content saves to MariaDB (/api/pages/:pageId/sections/:sectionId).
 * 3. Integrated glassmorphic page loading overlay while retrieving page schemas.
 */

/**
 * Interface representing a single CMS section record.
 */
interface CmsPageSection {
  id: number;
  title: string;
  type: string;
  content: Record<string, unknown>;
  settings?: Record<string, unknown>;
  position?: number;
  page_id?: number;
  status?: string;
}

/**
 * Interface representing a full CMS page schema returned from MariaDB.
 */
interface CmsPageData {
  id: number;
  title: string;
  slug: string;
  status?: string;
  sections: CmsPageSection[];
}

/**
 * Main PageEditor Functional Component.
 */
function PageEditor() {
  // Extract URL slug route parameter
  const { slug } = useParams();

  // Page schema data state
  const [page, setPage] = useState<CmsPageData | null>(null);

  // Loading spinner state while fetching schema from MariaDB
  const [loading, setLoading] = useState(true);

  // Error message state
  const [error, setError] = useState('');

  // Currently selected active section ID in editor workspace
  const [activeSectionId, setActiveSectionId] = useState<number | null>(null);

  // Toast notification feedback banner state
  const [toast, setToast] = useState<{ type: 'success' | 'error'; message: string } | null>(null);

  // Lifecycle effect: Fetch page schema by slug parameter on route change
  useEffect(() => {
    const fetchPageData = async () => {
      setLoading(true);
      setError('');
      try {
        // Query GET /api/pages/slug/:slug
        const res = await apiGet<ApiResponse<CmsPageData>>(`/api/pages/slug/${encodeURIComponent(slug ?? "")}`);
        if (res.success && res.data) {
          const sections = [...(res.data.sections || [])];

          // Guarantee 'team' section is available on 'about' page. Its workspace
          // is powered by the dedicated team member manager (TeamManagement).
          if (slug === 'about' && !sections.some(s => s.type === 'team' || s.type === 'about-team')) {
            sections.push({
              id: -1,
              page_id: res.data.id,
              type: 'team',
              title: 'Our Team',
              content: {
                tag: 'The People Behind the Farm',
                heading: 'Meet Our Team',
                members: [
                  { name: 'Jean-Pierre Uwimana', role: 'Founder & Farm Director', initials: 'JU', email: 'jp.uwimana@kainafresh.rw', phone_number: '+250 788 123 456' }
                ]
              },
              position: sections.length + 1,
              status: 'active'
            });
          }

          // Guarantee 'partners' section is available on 'home' and 'about' pages
          if ((slug === 'home' || slug === 'about') && !sections.some(s => s.type === 'partners')) {
            sections.push({
              id: -2,
              page_id: res.data.id,
              type: 'partners',
              title: 'Partners & Affiliates',
              content: {
                tag: 'Strategic Collaborations',
                heading: 'Our Trusted Partners & Cooperatives',
                subheading: 'Collaborating with certified farm cooperatives, exporters, and agricultural leaders across Rwanda.',
                partners: [
                  { partner_name: 'Musanze Organic Farmers Cooperative', partner_logo: '', partner_link: '#' }
                ]
              },
              position: sections.length + 2,
              status: 'active'
            });
          }

          setPage({ ...res.data, sections });
          
          // Auto-select the first section by default
          if (sections.length > 0) {
            setActiveSectionId(sections[0].id);
          }
        } else {
          setError((res.message as string) || 'Page not found.');
        }
      } catch (error) {
        console.error(error);
        setError('Failed to fetch page data. Please check connection.');
      } finally {
        setLoading(false);
      }
    };

    fetchPageData();
  }, [slug]);

  // Display the custom centered page skeleton while the schema is loading
  if (loading) return <DashboardSkeleton />;
  if (error) return <div className="cms-error"><AlertCircle /> {error}</div>;
  if (!page) return <div className="cms-error">Page not found.</div>;

  const activeSection = page.sections?.find(s => s.id === activeSectionId);

  const getSectionIcon = (type: string) => {
    switch (type) {
      case 'hero': return <ImageIcon size={18} />;
      case 'value_props': return <List size={18} />;
      case 'faqs': return <MessageSquare size={18} />;
      case 'story': return <FileText size={18} />;
      case 'team': case 'about-team': return <Users size={18} />;
      case 'partners': return <Handshake size={18} />;
      default: return <Layout size={18} />;
    }
  };

  return (
    <div className="page-editor">
      {/* Toast Notifications */}
      <div className="toast-container">
        {toast && (
          <Toast 
            message={toast.message} 
            type={toast.type} 
            onClose={() => setToast(null)} 
          />
        )}
      </div>

      {/* CMS Page Editor Header */}
      <div className="page-editor-header">
        <div className="header-left">
          <h1 className="page-title">Editing: {page.title}</h1>
          <span className={`status-badge ${page.status || 'published'}`}>
             <CheckCircle2 size={16} /> {page.status || 'Published'}
          </span>
        </div>
        <div className="header-right">
          <span className="page-meta">/{page.slug}</span>
        </div>
      </div>

      <div className="split-layout">
        {/* LEFT COLUMN: SECTIONS NAV */}
        <div className="sidebar-sections">
          <h3 className="sidebar-title">Page Sections</h3>
          <ul className="sections-nav">
            {page.sections && page.sections.length > 0 ? (
              page.sections.map(section => (
                <li 
                  key={section.id} 
                  className={`section-nav-item ${activeSectionId === section.id ? 'active' : ''}`}
                  onClick={() => setActiveSectionId(section.id)}
                >
                  <div className="section-nav-icon">
                    {getSectionIcon(section.type)}
                  </div>
                  <div className="section-nav-content">
                    <span className="section-nav-title">{section.title}</span>
                    <span className="section-nav-type">{section.type.replace('_', ' ')}</span>
                  </div>
                </li>
              ))
            ) : (
              <li className="cms-empty-sidebar">No sections available</li>
            )}
          </ul>
        </div>

        {/* RIGHT COLUMN: WORKSPACE */}
        <div className="workspace-area">
          {activeSection ? (
            <ActiveWorkspace 
              key={activeSection.id} 
              section={activeSection} 
              pageId={page.id} 
              onSaveSuccess={(type, message, savedSection) => {
                setToast({ type, message });
                if (savedSection && page) {
                  setPage(prev => {
                    if (!prev) return null;
                    const updatedSections = prev.sections.map(s => 
                      (s.id === activeSection.id || s.type === savedSection.type)
                        ? { ...s, ...savedSection, id: savedSection.id }
                        : s
                    );
                    return { ...prev, sections: updatedSections };
                  });
                  if (savedSection.id && savedSection.id > 0) {
                    setActiveSectionId(savedSection.id);
                  }
                }
              }}
            />
          ) : (
            <div className="cms-empty-state">
              <Layout size={48} />
              <h3>Select a section</h3>
              <p>Choose a page section from the sidebar to start editing its content.</p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

export default PageEditor;
