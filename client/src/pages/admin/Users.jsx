import { useState, useEffect } from 'react';
import { useI18n } from '../../contexts/I18nContext';
import { useAuth } from '../../contexts/AuthContext';
import api from '../../utils/api';
import { maskEmail } from '../../utils/maskEmail';

export default function AdminUsers() {
  const { t, language } = useI18n();
  const { user: currentUser } = useAuth();
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const [search, setSearch] = useState('');
  const [revealedIds, setRevealedIds] = useState(() => new Set());

  const toggleReveal = (id) => {
    setRevealedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) {
        next.delete(id);
      } else {
        next.add(id);
      }
      return next;
    });
  };

  useEffect(() => {
    loadUsers();
  }, []);

  const loadUsers = async () => {
    try {
      const response = await api.get('/admin/users');
      setUsers(response.data);
    } catch (err) {
      setError(err.message || t('admin.users.loadError'));
    } finally {
      setLoading(false);
    }
  };

  const handleToggleAdmin = async (userId, currentRole, email) => {
    const newRole = currentRole === 'admin' ? 'user' : 'admin';
    const confirmMessage = newRole === 'admin'
      ? t('admin.users.confirmMakeAdmin', { email })
      : t('admin.users.confirmRemoveAdmin', { email });

    if (!confirm(confirmMessage)) return;

    try {
      await api.put(`/admin/users/${userId}/role`, { role: newRole });
      setMessage(t('admin.users.roleUpdated', {
        email,
        role: newRole === 'admin' ? t('admin.users.roleAdminDesc') : t('admin.users.roleUserDesc')
      }));
      loadUsers();
    } catch (err) {
      setError(err.message || t('admin.users.roleUpdateError'));
    }
  };

  const handleSetValidator = async (userId, isValidator, email) => {
    setError('');
    setMessage('');
    try {
      await api.put(`/admin/users/${userId}/validator`, { isValidator });
      setMessage(
        isValidator
          ? t('admin.users.validatorEnabledSuccess', { email })
          : t('admin.users.validatorDisabledSuccess', { email })
      );
      loadUsers();
    } catch (err) {
      setError(err.message || t('admin.users.validatorUpdateError'));
    }
  };

  const handleDeleteUser = async (userId, email) => {
    if (!confirm(t('admin.users.confirmDeleteUser', { email }))) return;

    try {
      await api.delete(`/admin/users/${userId}`);
      setMessage(t('admin.users.userDeleted', { email }));
      loadUsers();
    } catch (err) {
      setError(err.message || t('admin.users.deleteError'));
    }
  };

  const formatDate = (dateString) => {
    const locale = language === 'fi' ? 'fi-FI' : language === 'sv' ? 'sv-SE' : 'en-US';
    return new Date(dateString).toLocaleDateString(locale, {
      year: 'numeric',
      month: 'short',
      day: 'numeric'
    });
  };

  const pendingValidatorCount = users.filter(
    (user) => user.role !== 'admin' && !user.is_validator && user.validator_requested_at
  ).length;

  const filteredUsers = users.filter(user =>
    user.email.toLowerCase().includes(search.toLowerCase())
  );

  if (loading) {
    return (
      <div className="loading">
        <div className="spinner"></div>
      </div>
    );
  }

  return (
    <div className="page">
      <div className="page-header">
        <h1 className="page-title">{t('admin.users.title')}</h1>
        <p className="page-subtitle">{t('admin.users.subtitle')}</p>
      </div>

      {error && <div className="alert alert-error">{error}</div>}
      {message && <div className="alert alert-success">{message}</div>}
      {pendingValidatorCount > 0 && (
        <div className="alert alert-warning" style={{ marginBottom: '1rem' }}>
          {t('admin.users.pendingRequestsBanner', { count: pendingValidatorCount })}
        </div>
      )}

      <div className="card">
        <div style={{ marginBottom: '1rem' }}>
          <input
            type="text"
            className="form-input"
            placeholder={t('admin.users.searchPlaceholder')}
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            style={{ maxWidth: 300 }}
          />
        </div>

        {filteredUsers.length === 0 ? (
          <p style={{ color: 'var(--text-secondary)' }}>{t('admin.users.noUsers')}</p>
        ) : (
          <div className="table-responsive" tabIndex={0} role="region" aria-label={t('admin.users.title')}>
            <table className="table">
              <thead>
                <tr>
                  <th>{t('admin.users.user')}</th>
                  <th>{t('admin.users.role')}</th>
                  <th>{t('admin.users.validator')}</th>
                  <th>{t('admin.users.recordings')}</th>
                  <th>{t('admin.users.validations')}</th>
                  <th>{t('admin.users.joined')}</th>
                  <th>{t('admin.users.actions')}</th>
                </tr>
              </thead>
              <tbody>
                {filteredUsers.map((user) => {
                  const isRevealed = revealedIds.has(user.id);
                  return (
                    <tr key={user.id}>
                      <td>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                          <strong>{isRevealed ? user.email : maskEmail(user.email)}</strong>
                          <button
                            type="button"
                            className="btn btn-outline btn-sm"
                            onClick={() => toggleReveal(user.id)}
                            aria-label={isRevealed ? t('common.hideEmail') : t('common.showEmail')}
                            style={{ padding: '0.2rem 0.5rem', fontSize: '0.75rem' }}
                          >
                            {isRevealed ? t('common.hide') : t('common.show')}
                          </button>
                          {user.id === currentUser?.id && (
                            <span style={{ fontSize: '0.75rem', color: 'var(--text-secondary)' }}>
                              ({t('admin.users.you')})
                            </span>
                          )}
                        </div>
                      </td>
                    <td>
                      <span className={`badge badge-${user.role === 'admin' ? 'primary' : 'success'}`}>
                        {user.role === 'admin' ? t('admin.users.userAdmin') : t('admin.users.userRegular')}
                      </span>
                    </td>
                    <td>
                      {user.role === 'admin' ? (
                        <span className="badge badge-primary">{t('admin.users.validatorAdmin')}</span>
                      ) : user.is_validator ? (
                        <span className="badge badge-success">{t('admin.users.validatorEnabled')}</span>
                      ) : user.validator_requested_at ? (
                        <span className="badge badge-warning">{t('admin.users.validatorPending')}</span>
                      ) : (
                        <span style={{ color: 'var(--text-secondary)', fontSize: '0.875rem' }}>
                          {t('admin.users.validatorOff')}
                        </span>
                      )}
                    </td>
                    <td>{user.recording_count || 0}</td>
                    <td>{user.validation_count || 0}</td>
                    <td style={{ fontSize: '0.875rem' }}>{formatDate(user.created_at)}</td>
                    <td>
                      {user.id !== currentUser?.id ? (
                        <div className="flex gap-1" style={{ flexWrap: 'wrap' }}>
                          {user.role !== 'admin' && (
                            user.validator_requested_at && !user.is_validator ? (
                              <>
                                <button
                                  onClick={() => handleSetValidator(user.id, true, user.email)}
                                  className="btn btn-secondary btn-sm"
                                >
                                  {t('admin.users.approveValidator')}
                                </button>
                                <button
                                  onClick={() => handleSetValidator(user.id, false, user.email)}
                                  className="btn btn-outline btn-sm"
                                >
                                  {t('admin.users.declineValidator')}
                                </button>
                              </>
                            ) : (
                              <button
                                onClick={() => handleSetValidator(user.id, !user.is_validator, user.email)}
                                className="btn btn-outline btn-sm"
                              >
                                {user.is_validator ? t('admin.users.disableValidator') : t('admin.users.enableValidator')}
                              </button>
                            )
                          )}
                          <button
                            onClick={() => handleToggleAdmin(user.id, user.role, user.email)}
                            className="btn btn-outline btn-sm"
                          >
                            {user.role === 'admin' ? t('admin.users.removeAdmin') : t('admin.users.makeAdmin')}
                          </button>
                          <button
                            onClick={() => handleDeleteUser(user.id, user.email)}
                            className="btn btn-danger btn-sm"
                          >
                            {t('admin.users.deleteUser')}
                          </button>
                        </div>
                      ) : (
                        <span style={{ color: 'var(--text-secondary)', fontSize: '0.875rem' }}>—</span>
                      )}
                    </td>
                  </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}

        <div style={{ marginTop: '1rem', fontSize: '0.875rem', color: 'var(--text-secondary)' }}>
          {filteredUsers.length === 1
            ? t('admin.users.userCountSingular', { count: filteredUsers.length })
            : t('admin.users.userCountPlural', { count: filteredUsers.length })}
          {search && ` ${t('admin.users.matchingSearch', { search })}`}
        </div>
      </div>
    </div>
  );
}
