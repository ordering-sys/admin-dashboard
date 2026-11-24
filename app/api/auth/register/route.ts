import { NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";
import bcrypt from "bcryptjs";
import { getTenantActor, tenantData } from '@/lib/tenant';
import { getRestaurantPlan, planBlockMessage } from '@/lib/subscription';
import { isRole } from '@/lib/roles';
import { getT } from '@/lib/i18n-server';

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY!
);

export async function POST(request: Request) {
  const t = await getT();
  try {
    const actor = await getTenantActor(['admin']);
    if (!actor) return NextResponse.json({ error: t('You do not have permission to do this.', 'អ្នកគ្មានសិទ្ធិធ្វើសកម្មភាពនេះទេ។') }, { status: 403 });
    const { email, password, name, role } = await request.json();

    // Validate input
    if (typeof email !== 'string' || typeof password !== 'string' || typeof name !== 'string' || !email.trim() || !name.trim() || !isRole(role)) {
      return NextResponse.json(
        { error: t('Missing required fields', 'ខ្វះព័ត៌មានដែលត្រូវការ') },
        { status: 400 }
      );
    }

    // Client admins can create restaurant staff only. Client owner accounts use /platform.
    if (role !== 'cashier' && role !== 'chef') {
      return NextResponse.json({ error: t('You do not have permission to do this.', 'អ្នកគ្មានសិទ្ធិធ្វើសកម្មភាពនេះទេ។') }, { status: 403 });
    }
    if (password.length < 8 || Buffer.byteLength(password, 'utf8') > 72 || name.trim().length > 200 || email.length > 200 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      return NextResponse.json(
        { error: t('Enter a valid name, email, and password of 8–72 bytes', 'សូមបញ្ចូលឈ្មោះ អ៊ីមែលត្រឹមត្រូវ និងពាក្យសម្ងាត់ប្រវែង 8–72 បៃ') },
        { status: 400 }
      );
    }

    // Enforce the plan's staff allowance. The owner's admin account counts too.
    const subscription = await getRestaurantPlan(actor.restaurantId);
    const blocked = planBlockMessage(subscription);
    if (blocked || !subscription.plan) {
      return NextResponse.json({ error: blocked ? t(blocked) : t('Unable to check your subscription.', 'មិនអាចពិនិត្យការជាវរបស់អ្នកបានទេ។') }, { status: subscription.error ? 503 : 403 });
    }
    const { count, error: countError } = await tenantData(actor).activeStaffCount();
    if (countError) {
      return NextResponse.json({ error: t('Unable to check your plan. Please try again.', 'មិនអាចពិនិត្យគម្រោងរបស់អ្នកបានទេ។ សូមព្យាយាមម្តងទៀត។') }, { status: 503 });
    }
    if ((count ?? 0) >= subscription.plan.staffLimit) {
      return NextResponse.json(
        { error: t(`Your ${subscription.plan.planName} plan allows ${subscription.plan.staffLimit} accounts, including the owner. Contact us to upgrade your plan.`, `គម្រោង ${subscription.plan.planName} របស់អ្នកអនុញ្ញាត ${subscription.plan.staffLimit} គណនី រួមទាំងម្ចាស់ហាង។ សូមទាក់ទងយើងដើម្បីដំឡើងគម្រោង។`) },
        { status: 403 }
      );
    }

    // Check if user already exists
    const { data: existingUser } = await supabase
      .from("admin_users")
      .select("id")
      .eq("email", email.trim().toLowerCase())
      .single();

    if (existingUser) {
      return NextResponse.json(
        { error: t('User already exists', 'អ្នកប្រើប្រាស់នេះមានរួចហើយ') },
        { status: 400 }
      );
    }

    // Hash password
    const password_hash = await bcrypt.hash(password, 10);

    // Create user
    const { data, error } = await supabase
      .from("admin_users")
      .insert([
        {
          email: email.trim().toLowerCase(),
          password_hash,
          name: name.trim(),
          role,
          restaurant_id: actor.restaurantId,
          created_at: new Date().toISOString(),
        }
      ])
      .select('id')
      .single();

    if (error) {
      console.error("Registration error:", error);
      return NextResponse.json(
        { error: t('Failed to create user', 'មិនអាចបង្កើតអ្នកប្រើប្រាស់បានទេ') },
        { status: 500 }
      );
    }

    return NextResponse.json(
      { message: t('User created successfully', 'បានបង្កើតអ្នកប្រើប្រាស់ដោយជោគជ័យ'), userId: data.id },
      { status: 201 }
    );
  } catch (error) {
    console.error("Registration error:", error);
    return NextResponse.json(
      { error: t('Internal server error', 'មានបញ្ហាម៉ាស៊ីនមេ') },
      { status: 500 }
    );
  }
}
