import { useEffect, useState } from 'react';
import { Link } from '@/context/RouterContext';
import { useAuth } from '@/context/AuthContext';
import { LoadingSpinner } from '@/components/LoadingIndicator';

export function AccountPage() {
  const { user, updateProfile, changePassword } = useAuth();
  const [name, setName] = useState(user?.name || '');
  const [phone, setPhone] = useState(user?.phone || '');
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [profileMessage, setProfileMessage] = useState<string | null>(null);
  const [passwordMessage, setPasswordMessage] = useState<string | null>(null);
  const [profileSaving, setProfileSaving] = useState(false);
  const [passwordSaving, setPasswordSaving] = useState(false);

  useEffect(() => {
    setName(user?.name || '');
    setPhone(user?.phone || '');
  }, [user?.id, user?.name, user?.phone]);

  if (!user) {
    return (
      <div className="min-h-screen bg-[#edf4f4] flex items-center justify-center">
        <div className="mx-4 rounded-lg bg-white p-6 text-center sm:p-8">
          <p className="font-semibold text-gray-900">Sign in to manage your account.</p>
          <Link to="/login" className="inline-block mt-4 text-blue-600 hover:underline">Sign in</Link>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#edf4f4] px-4 py-8">
      <div className="mx-auto max-w-3xl space-y-4">
        <section className="rounded-lg bg-white p-4 sm:p-6">
          <h1 className="text-xl font-bold text-gray-900">Your Profile</h1>
          <p className="mt-1 break-all text-sm text-gray-500">{user.email}</p>
          <form
            className="mt-5 space-y-4"
            onSubmit={async (event) => {
              event.preventDefault();
              setProfileSaving(true);
              setProfileMessage(null);
              try {
                await updateProfile({ name, phone });
                setProfileMessage('Profile updated successfully.');
              } catch (error) {
                setProfileMessage(error instanceof Error ? error.message : 'Unable to update your profile.');
              } finally {
                setProfileSaving(false);
              }
            }}
          >
            <label className="block text-sm font-medium text-gray-700">
              Name
              <input required value={name} onChange={(event) => setName(event.target.value)} className="mt-1 block w-full rounded border border-gray-300 px-3 py-2 font-normal" />
            </label>
            <label className="block text-sm font-medium text-gray-700">
              Phone
              <input value={phone} onChange={(event) => setPhone(event.target.value)} className="mt-1 block w-full rounded border border-gray-300 px-3 py-2 font-normal" />
            </label>
            <button disabled={profileSaving} className="rounded-full border border-[#75d8d0] bg-[#9de8e1] px-5 py-2 text-sm font-medium disabled:opacity-60">
              {profileSaving && <LoadingSpinner className="mr-1 h-3.5 w-3.5 align-[-2px]" />}
              {profileSaving ? 'Saving...' : 'Save Profile'}
            </button>
            {profileMessage && <p role="status" className="text-sm text-gray-700">{profileMessage}</p>}
          </form>
        </section>

        <section className="rounded-lg bg-white p-4 sm:p-6">
          <h2 className="text-xl font-bold text-gray-900">Change Password</h2>
          <form
            className="mt-5 space-y-4"
            onSubmit={async (event) => {
              event.preventDefault();
              setPasswordMessage(null);
              if (newPassword !== confirmPassword) {
                setPasswordMessage('New password and confirmation do not match.');
                return;
              }
              setPasswordSaving(true);
              try {
                await changePassword(currentPassword, newPassword);
                setCurrentPassword('');
                setNewPassword('');
                setConfirmPassword('');
                setPasswordMessage('Password changed successfully.');
              } catch (error) {
                setPasswordMessage(error instanceof Error ? error.message : 'Unable to change your password.');
              } finally {
                setPasswordSaving(false);
              }
            }}
          >
            <label className="block text-sm font-medium text-gray-700">
              Current password
              <input type="password" autoComplete="current-password" required value={currentPassword} onChange={(event) => setCurrentPassword(event.target.value)} className="mt-1 block w-full rounded border border-gray-300 px-3 py-2 font-normal" />
            </label>
            <label className="block text-sm font-medium text-gray-700">
              New password
              <input type="password" autoComplete="new-password" required value={newPassword} onChange={(event) => setNewPassword(event.target.value)} className="mt-1 block w-full rounded border border-gray-300 px-3 py-2 font-normal" />
            </label>
            <label className="block text-sm font-medium text-gray-700">
              Confirm new password
              <input type="password" autoComplete="new-password" required value={confirmPassword} onChange={(event) => setConfirmPassword(event.target.value)} className="mt-1 block w-full rounded border border-gray-300 px-3 py-2 font-normal" />
            </label>
            <button disabled={passwordSaving} className="rounded-full border border-[#75d8d0] bg-[#9de8e1] px-5 py-2 text-sm font-medium disabled:opacity-60">
              {passwordSaving && <LoadingSpinner className="mr-1 h-3.5 w-3.5 align-[-2px]" />}
              {passwordSaving ? 'Updating...' : 'Change Password'}
            </button>
            {passwordMessage && <p role="status" className="text-sm text-gray-700">{passwordMessage}</p>}
          </form>
        </section>
      </div>
    </div>
  );
}
