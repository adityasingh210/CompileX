import React, { useState } from 'react';
import { Plus, Edit, Trash2, Video,Users } from 'lucide-react';
import { NavLink } from 'react-router';
import '../App.css';

function Admin() {
  const [selectedOption, setSelectedOption] = useState(null);

  const adminOptions = [
    {
      id: 'create',
      title: 'Create Problem',
      description: 'Add a new coding problem to the platform',
      icon: Plus,
      color: 'green',
      route: '/admin/create'
    },
    {
      id: 'update',
      title: 'Update Problem',
      description: 'Edit existing problems and their details',
      icon: Edit,
      color: 'amber',
      route: '/admin/update'
    },
    {
      id: 'delete',
      title: 'Delete Problem',
      description: 'Remove problems from the platform',
      icon: Trash2,
      color: 'red',
      route: '/admin/delete'
    },
    {
      id: 'video',
      title: 'Video Problem',
      description: 'Upload and delete editorial videos',
      icon: Video,
      color: 'accent',
      route: '/admin/video'
    },
    {
    id: 'users',
    title: 'Manage Users',
    description: 'View, search, promote or delete users',
    icon: Users,
    color: 'blue',
    route: '/admin/users'
  }
  ];

  return (
    <div className="cxa-root">
      {/* Header */}
      <div className="cxa-admin-header">
        <div className="cxa-admin-eyebrow">// admin console</div>
        <h1 className="cxa-admin-title">Admin Panel</h1>
        <p className="cxa-admin-sub">Manage coding problems on CompileX.</p>
      </div>

      {/* Admin Options Grid */}
      <div className="cxa-admin-grid">
        {adminOptions.map((option) => {
          const IconComponent = option.icon;
          return (
            <NavLink
              key={option.id}
              to={option.route}
              className="cxa-admin-card"
              onClick={() => setSelectedOption(option.id)}
            >
              <div className={`cxa-admin-icon cxa-admin-icon-${option.color}`}>
                <IconComponent size={22} />
              </div>
              <div className="cxa-admin-card-title">{option.title}</div>
              <div className="cxa-admin-card-desc">{option.description}</div>
              <span className={`cxa-admin-cta cxa-admin-cta-${option.color}`}>
                $ {option.id}-problem
                <svg width="12" height="12" viewBox="0 0 12 12" fill="none" aria-hidden="true">
                  <path d="M4 2.5L8 6l-4 3.5" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" />
                </svg>
              </span>
            </NavLink>
          );
        })}
      </div>
    </div>
  );
}

export default Admin;