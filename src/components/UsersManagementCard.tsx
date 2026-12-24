import { Shield, UserPlus, Users } from 'lucide-react';
import { useEffect, useState, type FormEvent } from 'react';
import { GlassCard } from './GlassCard';
import { api, ApiError } from '../services/api';
import type { AuthUser, Permission } from '../types';

interface UsersManagementCardProps {
  onNotify: (type: 'success' | 'error' | 'info', title: string, description?: string) => void;
}

const PERMISSION_LABELS: Record<Permission, string> = {
  view: 'مشاهده',
  create: 'ثبت / ویرایش',
  delete: 'حذف',
  admin: 'مدیر (Admin)',
};

const ALL_PERMISSIONS: Permission[] = ['view', 'create', 'delete', 'admin'];

export function UsersManagementCard({ onNotify }: UsersManagementCardProps) {
  const [users, setUsers] = useState<AuthUser[]>([]);
  const [username, setUsername] = useState('');
  const [fullName, setFullName] = useState('');
  const [password, setPassword] = useState('');
  const [perms, setPerms] = useState<Permission[]>(['view', 'create']);
  const [submitting, setSubmitting] = useState(false);

  const loadUsers = () => {
    api.users
      .list()
      .then(setUsers)
      .catch((err) => {
        onNotify('error', 'خطا در دریافت کاربران', err instanceof ApiError ? err.message : undefined);
      });
  };

  useEffect(() => {
    loadUsers();
  }, []);

  const togglePerm = (perm: Permission) => {
    setPerms((prev) => (prev.includes(perm) ? prev.filter((p) => p !== perm) : [...prev, perm]));
  };

  const handleCreate = async (event: FormEvent) => {
    event.preventDefault();
    if (!username.trim() || !fullName.trim() || password.length < 6) {
      onNotify('error', 'اطلاعات ناقص است', 'نام کاربری، نام کامل و رمز حداقل ۶ کاراکتر وارد کنید.');
      return;
    }
    setSubmitting(true);
    try {
      await api.users.create({
        username: username.trim(),
        full_name: fullName.trim(),
        password,
        permissions: perms.length > 0 ? perms : ['view'],
      });
      setUsername('');
      setFullName('');
      setPassword('');
      setPerms(['view', 'create']);
      onNotify('success', 'کاربر جدید ایجاد شد', 'دسترسی‌ها در Backend اعمال و فعال شدند.');
      loadUsers();
    } catch (err) {
      onNotify('error', 'خطا در ایجاد کاربر', err instanceof ApiError ? err.message : undefined);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <GlassCard className="p-6">
      <div className="flex items-center gap-2.5 border-b border-slate-200/70 pb-4">
        <div className="flex h-9 w-9 items-center justify-center rounded-2xl bg-sky-100/90 text-sky-700">
          <Users className="h-4.5 w-4.5" />
        </div>
        <div>
          <h2 className="text-base font-bold text-slate-800">مدیریت کاربران و سطوح دسترسی</h2>
          <p className="text-[11px] text-slate-500">
            بررسی واقعی مجوزها روی تمامی APIهای Backend انجام می‌شود.
          </p>
        </div>
      </div>

      <div className="mt-5 grid grid-cols-1 gap-5 lg:grid-cols-12">
        <form
          onSubmit={handleCreate}
          className="space-y-3 rounded-2xl border border-white/85 bg-white/60 p-4 lg:col-span-5"
        >
          <p className="flex items-center gap-1.5 text-xs font-bold text-slate-700">
            <UserPlus className="h-4 w-4 text-sky-600" />
            ساخت حساب کاربری جدید
          </p>
          <input
            type="text"
            dir="ltr"
            value={username}
            onChange={(e) => setUsername(e.target.value)}
            placeholder="username (مثلاً seller1)"
            className="soft-input w-full rounded-xl px-3 py-2 text-left text-xs text-slate-800"
          />
          <input
            type="text"
            value={fullName}
            onChange={(e) => setFullName(e.target.value)}
            placeholder="نام و نام خانوادگی"
            className="soft-input w-full rounded-xl px-3 py-2 text-xs text-slate-800"
          />
          <input
            type="password"
            dir="ltr"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="رمز عبور (حداقل ۶ کاراکتر)"
            className="soft-input w-full rounded-xl px-3 py-2 text-left text-xs text-slate-800"
          />
          <div className="flex flex-wrap gap-1.5 pt-1">
            {ALL_PERMISSIONS.map((perm) => (
              <button
                key={perm}
                type="button"
                onClick={() => togglePerm(perm)}
                className={`rounded-full border px-2.5 py-1 text-[11px] font-medium transition-colors ${
                  perms.includes(perm)
                    ? 'border-sky-300 bg-sky-100/90 text-sky-800'
                    : 'border-slate-200 bg-white/70 text-slate-500'
                }`}
              >
                {PERMISSION_LABELS[perm]}
              </button>
            ))}
          </div>
          <button
            type="submit"
            disabled={submitting}
            className="fab-blue w-full rounded-full py-2 text-xs font-semibold text-white disabled:opacity-50"
          >
            {submitting ? 'در حال ثبت...' : 'ایجاد کاربر'}
          </button>
        </form>

        <div className="space-y-2.5 lg:col-span-7">
          {users.map((user) => (
            <div
              key={user.id}
              className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-white/85 bg-white/65 px-4 py-3 text-xs"
            >
              <div>
                <p className="font-bold text-slate-800">
                  {user.fullName}{' '}
                  <span dir="ltr" className="font-normal text-slate-500">
                    (@{user.username})
                  </span>
                </p>
                <div className="mt-1.5 flex flex-wrap gap-1">
                  {user.permissions.map((perm) => (
                    <span
                      key={perm}
                      className="inline-flex items-center gap-1 rounded-full bg-indigo-50 px-2 py-0.5 text-[10px] font-semibold text-indigo-700"
                    >
                      <Shield className="h-2.5 w-2.5" />
                      {PERMISSION_LABELS[perm] ?? perm}
                    </span>
                  ))}
                </div>
              </div>
              <span
                className={`rounded-full px-2.5 py-0.5 text-[10px] font-semibold ${
                  user.isActive ? 'bg-emerald-100 text-emerald-700' : 'bg-rose-100 text-rose-700'
                }`}
              >
                {user.isActive ? 'فعال' : 'غیرفعال'}
              </span>
            </div>
          ))}
        </div>
      </div>
    </GlassCard>
  );
}
