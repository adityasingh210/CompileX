import React, { useState, useEffect, useCallback } from 'react';
import { Search, ShieldPlus, Trash2 } from 'lucide-react';
import '../App.css';
import axios from 'axios';
import axiosClient from '../utils/axiosClient'


function AdminUsers() {
  const [users, setUsers] = useState([]);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [actionId, setActionId] = useState(null); 

  const fetchUsers = useCallback(async (query) => {
  setLoading(true);
  setError('');
  try {
    const url = query
      ? `user/admin/user/search?search=${encodeURIComponent(query)}`
      : `user/admin/users`;

    const { data } = await axiosClient.get(url);
    setUsers(data.users || []);
  } catch (err) {
    setError(err?.response?.data?.message || 'Failed to fetch users');
  } finally {
    setLoading(false);
  }
}, []);

  useEffect(() => {
    fetchUsers('');
  }, [fetchUsers]);

  // debounce search
  useEffect(() => {
    const timer = setTimeout(() => fetchUsers(search), 400);
    return () => clearTimeout(timer);
  }, [search, fetchUsers]);

 const handleMakeAdmin = async (user) => {
  if (!window.confirm(`${user.firstName} ko admin banana hai?`)) return;
  setActionId(user._id);
  try {
    await axiosClient.post('/admin/register', {
      emailId: user.emailId // ya userId, jo bhi adminRegister expect kare
    });

    setUsers((prev) =>
      prev.map((u) => (u._id === user._id ? { ...u, role: 'admin' } : u))
    );
  } catch (err) {
    setError(err?.response?.data?.message || 'Failed to make admin');
  } finally {
    setActionId(null);
  }
};

const handleDelete = async (user) => {
  if (!window.confirm(`Do You Want to Delete ${user.firstName} ${user.lastName} ,This Action Cannot be Undo`)) return;
  setActionId(user._id);
  try {
    await axiosClient.delete(`/admin/user/${user._id}`);
    setUsers((prev) => prev.filter((u) => u._id !== user._id));
  } catch (err) {
    setError(err?.response?.data?.message || 'Failed to delete user');
  } finally {
    setActionId(null);
  }
};

  return (
    <div className="cxa-root">
      <div className="cxa-admin-header">
        <div className="cxa-admin-eyebrow">// admin console</div>
        <h1 className="cxa-admin-title">Manage Users</h1>
        <p className="cxa-admin-sub">Search, promote, or remove users from CompileX.</p>
      </div>

      <div className="cxa-users-searchbar">
        <Search size={16} />
        <input
          type="text"
          placeholder="Search by name or email..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
      </div>

      {error && <div className="cxa-users-error">{error}</div>}

      <div className="cxa-users-list">
        {loading && <div className="cxa-users-loading">Loading...</div>}

        {!loading && users.length === 0 && (
          <div className="cxa-users-empty">No users found.</div>
        )}

        {!loading &&
          users.map((user) => (
            <div key={user._id} className="cxa-user-row">
              <div className="cxa-user-info">
                <span className="cxa-user-name">
                  {user.firstName} {user.lastName}
                </span>
                <span className="cxa-user-email">{user.emailId}</span>
                <span className={`cxa-user-role cxa-user-role-${user.role}`}>
                  {user.role}
                </span>
              </div>

              <div className="cxa-user-actions">
                {user.role !== 'admin' && (
                  <button
                    className="cxa-user-btn cxa-user-btn-admin"
                    disabled={actionId === user._id}
                    onClick={() => handleMakeAdmin(user)}
                  >
                    <ShieldPlus size={16} /> Make Admin
                  </button>
                )}
                <button
                  className="cxa-user-btn cxa-user-btn-delete"
                  disabled={actionId === user._id}
                  onClick={() => handleDelete(user)}
                >
                  <Trash2 size={16} /> Delete
                </button>
              </div>
            </div>
          ))}
      </div>
    </div>
  );
}

export default AdminUsers;