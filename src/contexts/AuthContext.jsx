import { createContext, useContext, useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { backgroundSyncService } from "@/services/backgroundSyncService";
import { toast } from "sonner";

const AuthContext = createContext(null);

export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(null);
  const [enterprise, setEnterprise] = useState(null);
  const [loading, setLoading] = useState(true);

  // Zimbabwe phone normalizer (accepts 7XXXXXXXX format)
  const normalizePhone = (input) => {
    if (!input) return null;
    let digits = input.replace(/\D/g, "");
    if (digits.startsWith("263")) digits = digits.substring(3);
    if (digits.startsWith("0")) digits = digits.substring(1);
    if (digits.length !== 9 || !digits.startsWith("7")) return null;
    return `+263${digits}`;
  };

  const limitPhoneLength = (value) => {
    // Only allow digits, limit to 9 characters
    let digits = value.replace(/\D/g, "");
    if (digits.length > 9) digits = digits.slice(0, 9);
    return digits;
  };

  const makeAliasEmail = (phone) => `${phone.replace("+", "")}@blueprint.com`;

  const fetchEnterprise = async (userId) => {
    try {
      const { data, error } = await supabase
        .from("enterprises")
        .select("*")
        .eq("id", userId)
        .single();

      if (!error && data) {
        setEnterprise(data);
        try {
          const { syncService } = await import('@/services/syncService');
          const { default: db } = await import('@/services/db');
          await db.enterprises.put(data);
          await syncService.pullRemoteChanges(userId);
        } catch (syncError) {
          console.log('Initial sync warning:', syncError);
        }
      } else if (error?.code === 'PGRST116') {
        // Enterprise doesn't exist in Supabase yet — check local IndexedDB
        try {
          const { default: db } = await import('@/services/db');
          const local = await db.enterprises.get(userId);
          if (local) {
            setEnterprise(local);
            // Push it to Supabase now that we have a session
            const { error: insertErr } = await supabase.from('enterprises').upsert(
              {
                ...local,
                created_at: local.created_at instanceof Date ? local.created_at.toISOString() : local.created_at,
                updated_at: local.updated_at instanceof Date ? local.updated_at.toISOString() : local.updated_at,
                last_sync_at: local.last_sync_at instanceof Date ? local.last_sync_at.toISOString() : local.last_sync_at,
              },
              { onConflict: 'id' }
            );
            if (!insertErr) {
              // Clear enterprise from sync queue
              await db.sync_queue
                .filter(q => q.record_id === userId && q.table_name === 'enterprises')
                .delete();
              console.log('✅ Enterprise pushed to Supabase on login');
            } else {
              console.warn('Enterprise push on login failed:', insertErr.message);
            }
          }
        } catch (localErr) {
          console.error('Error reading local enterprise:', localErr);
        }
      } else {
        console.error('Error fetching enterprise:', error);
      }
    } catch (error) {
      console.error('Error fetching enterprise:', error);
    }
  };

  const signUpWithEmail = async (email, password, businessName = "") => {
    if (!email || !email.includes("@")) throw new Error("Invalid email address");

    const redirectUrl = `${window.location.origin}/`;

    // Step 1: Create the Supabase auth user
    const { data, error } = await supabase.auth.signUp({
      email: email.trim().toLowerCase(),
      password,
      options: {
        emailRedirectTo: redirectUrl,
        data: { business_name: businessName },
      },
    });

    if (error) throw error;

    // data.user is set even when email confirmation is required,
    // but data.session is null until they confirm.
    // We always create the enterprise locally and attempt Supabase.
    if (!data.user) throw new Error("Sign up failed — no user returned.");

    const enterpriseData = {
      id: data.user.id,
      phone_number: email.trim().toLowerCase(),
      business_name: businessName || "My Business",
      theme_color: "#3B82F6",
      payment_methods_details: [
        { type: "cash", provider: "Cash", account: "", enabled: true },
      ],
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
      last_sync_at: new Date().toISOString(),
    };

    // Step 2: Save enterprise to IndexedDB immediately (works offline + no session needed)
    try {
      const { default: db } = await import('@/services/db');
      await db.enterprises.put({
        ...enterpriseData,
        created_at: new Date(enterpriseData.created_at),
        updated_at: new Date(enterpriseData.updated_at),
        last_sync_at: new Date(enterpriseData.last_sync_at),
      });
      console.log('✅ Enterprise saved to IndexedDB');
    } catch (localError) {
      console.error('IndexedDB error:', localError);
      throw new Error('Failed to initialize local storage. Please try again.');
    }

    // Step 3: Try to insert into Supabase.
    // With email confirmation OFF, data.session is active immediately.
    // We explicitly set the session so the insert uses the right auth token.
    if (data.session) {
      await supabase.auth.setSession(data.session);
    }

    const { error: enterpriseError } = await supabase
      .from("enterprises")
      .insert(enterpriseData);

    if (enterpriseError) {
      console.warn('Enterprise insert deferred:', enterpriseError.message);
      // Queue it — will be retried on next sync
      try {
        const { default: db } = await import('@/services/db');
        await db.sync_queue.add({
          table_name: 'enterprises',
          record_id: data.user.id,
          operation: 'create',
          data: enterpriseData,
          created_at: new Date(),
        });
      } catch (_) {}
    } else {
      console.log('✅ Enterprise saved to Supabase');
      // Clear any stale queue entries for this enterprise
      try {
        const { default: db } = await import('@/services/db');
        await db.sync_queue
          .filter(q => q.record_id === data.user.id && q.table_name === 'enterprises')
          .delete();
      } catch (_) {}
    }

    // Step 4: Set state so the app can proceed immediately
    setEnterprise(enterpriseData);

    return data;
  };

  const signInWithEmail = async (email, password) => {
    if (!email || !email.includes("@")) throw new Error("Invalid email address");

    const { data, error } = await supabase.auth.signInWithPassword({
      email: email.trim().toLowerCase(),
      password,
    });

    if (error) throw error;

    if (data.user) {
      await fetchEnterprise(data.user.id);
    }

    return data;
  };

  const signUp = async (phoneInput, password, businessName = "") => {
    const phone = normalizePhone(phoneInput);
    if (!phone) throw new Error("Invalid Zimbabwe phone number");

    const email = makeAliasEmail(phone);
    const redirectUrl = `${window.location.origin}/`;

    // Step 1: Create auth user
    const { data, error } = await supabase.auth.signUp({
      email,
      password,
      options: {
        emailRedirectTo: redirectUrl,
        data: {
          phone_number: phone,
          business_name: businessName,
        },
      },
    });

    if (error) throw error;

    if (data.user) {
      const enterpriseData = {
        id: data.user.id,
        phone_number: phone,
        business_name: businessName || "My Business",
        theme_color: "#3B82F6",
        payment_methods_details: [
          { type: "cash", provider: "Cash", account: "", enabled: true },
        ],
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
        last_sync_at: new Date().toISOString()
      };

      // Step 2: Create enterprise in Supabase (CRITICAL)
      const { error: enterpriseError } = await supabase
        .from("enterprises")
        .insert(enterpriseData);

      if (enterpriseError) {
        console.error('Failed to create enterprise in Supabase:', enterpriseError);
      }

      // Step 3: Create enterprise in IndexedDB (CRITICAL for offline-first)
      try {
        const { default: db } = await import('@/services/db');
        const localEnterpriseData = {
          ...enterpriseData,
          created_at: new Date(enterpriseData.created_at),
          updated_at: new Date(enterpriseData.updated_at),
          last_sync_at: new Date(enterpriseData.last_sync_at)
        };
        
        await db.enterprises.put(localEnterpriseData);
        console.log('✅ Enterprise created in local IndexedDB');

        // Step 4: If Supabase insert failed, add to sync queue for retry
        if (enterpriseError) {
          await db.sync_queue.add({
            table_name: 'enterprises',
            record_id: data.user.id,
            operation: 'create',
            data: enterpriseData,
            created_at: new Date()
          });
          console.log('⚠️ Enterprise added to sync queue for retry');
        }
      } catch (localError) {
        console.error('Failed to create enterprise in IndexedDB:', localError);
        throw new Error('Failed to initialize local storage. Please try again.');
      }

      // Step 5: CRITICAL - Set enterprise state immediately to avoid race condition
      setEnterprise(enterpriseData);
      console.log('✅ Enterprise state set immediately after signup');
    }

    return data;
  };

  const signIn = async (phoneInput, password) => {
    const phone = normalizePhone(phoneInput);
    if (!phone) throw new Error("Invalid Zimbabwe phone number");

    const email = makeAliasEmail(phone);

    const { data, error } = await supabase.auth.signInWithPassword({
      email,
      password,
    });

    if (error) throw error;

    if (data.user) {
      await fetchEnterprise(data.user.id);
    }

    return data;
  };

  const signOut = async () => {
    await supabase.auth.signOut();
    setUser(null);
    setEnterprise(null);
  };

  // Initialize background sync when enterprise is loaded
  useEffect(() => {
    if (enterprise?.id) {
      // Initialize background sync service
      backgroundSyncService.initialize(enterprise.id, (event) => {
        switch (event.type) {
          case 'online':
            toast.info('📶 Connection restored', {
              description: 'Checking for pending changes...'
            });
            break;
          case 'offline':
            toast.warning('📵 You are offline', {
              description: 'Changes will sync when connection is restored'
            });
            break;
          case 'start':
            toast.loading('☁️ Auto-syncing...', {
              id: 'auto-sync',
              description: `Syncing ${event.count} pending changes`
            });
            break;
          case 'success':
            toast.success('✅ Auto-sync completed', {
              id: 'auto-sync',
              description: event.result.message || `Synced ${event.result.synced} changes`
            });
            break;
          case 'error':
            toast.error('❌ Auto-sync failed', {
              id: 'auto-sync',
              description: event.error || 'Will retry when connection is stable'
            });
            break;
        }
      });
    }

    return () => {
      if (enterprise?.id) {
        backgroundSyncService.cleanup();
      }
    };
  }, [enterprise?.id]);

  useEffect(() => {
    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((event, session) => {
      const currentUser = session?.user ?? null;
      setUser(currentUser);
      if (currentUser) {
        fetchEnterprise(currentUser.id);
      } else {
        setEnterprise(null);
      }
      setLoading(false);
    });

    supabase.auth.getSession().then(({ data: { session } }) => {
      const currentUser = session?.user ?? null;
      setUser(currentUser);
      if (currentUser) {
        fetchEnterprise(currentUser.id);
      }
      setLoading(false);
    });

    return () => {
      subscription.unsubscribe();
    };
  }, []);

  const refreshEnterprise = async () => {
    if (user) await fetchEnterprise(user.id);
  };

  /** Update enterprise settings (currency, theme_color, etc.) locally + queue sync */
  const updateEnterpriseSettings = async (updates) => {
    if (!enterprise?.id) return;
    const updated = {
      ...enterprise,
      ...updates,
      updated_at: new Date().toISOString(),
      version: (enterprise.version || 1) + 1,
    };
    setEnterprise(updated);
    try {
      const { default: db } = await import('@/services/db');
      await db.enterprises.put(updated);
      await db.sync_queue.add({
        table_name: 'enterprises',
        record_id: enterprise.id,
        operation: 'update',
        data: updates,
        created_at: new Date(),
      });
      // Best-effort immediate push
      const { supabase: sb } = await import('@/integrations/supabase/client');
      await sb.from('enterprises').update(updates).eq('id', enterprise.id);
    } catch (e) {
      console.warn('Settings update deferred to sync:', e.message);
    }
  };

  const value = {
    user,
    enterprise,
    loading,
    normalizePhone,
    limitPhoneLength,
    signUp,
    signIn,
    signUpWithEmail,
    signInWithEmail,
    signOut,
    refreshEnterprise,
    updateEnterpriseSettings,
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
};

export const useAuth = () => {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error("useAuth must be used within an AuthProvider");
  }
  return ctx;
};
