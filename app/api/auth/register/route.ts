import { NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";
import bcrypt from "bcryptjs";
import { getTenantActor } from '@/lib/tenant';
import { isRole } from '@/lib/roles';

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY!
);

export async function POST(request: Request) {
  try {
    const actor = await getTenantActor(['admin']);
    if (!actor) return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    const { email, password, name, role } = await request.json();

    // Validate input
    if (typeof email !== 'string' || typeof password !== 'string' || typeof name !== 'string' || !email.trim() || !name.trim() || !isRole(role)) {
      return NextResponse.json(
        { error: "Missing required fields" },
        { status: 400 }
      );
    }

    // Client admins can create restaurant staff only. Client owner accounts use /platform.
    if (role !== 'cashier' && role !== 'chef') {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    }
    if (password.length < 8 || Buffer.byteLength(password, 'utf8') > 72 || name.trim().length > 200 || email.length > 200 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      return NextResponse.json(
        { error: "Enter a valid name, email, and password of 8–72 bytes" },
        { status: 400 }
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
        { error: "User already exists" },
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
        { error: "Failed to create user" },
        { status: 500 }
      );
    }

    return NextResponse.json(
      { message: "User created successfully", userId: data.id },
      { status: 201 }
    );
  } catch (error) {
    console.error("Registration error:", error);
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 }
    );
  }
}

