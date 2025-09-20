import bcrypt from 'bcryptjs';
import { supabase, professionService } from './supabase';

export interface AuthUser {
  id: string;
  name: string;
  email?: string;
  phone?: string;
  type: 'user' | 'worker';
}

export class AuthService {
  private static instance: AuthService;
  private currentUser: AuthUser | null = null;

  static getInstance() {
    if (!AuthService.instance) {
      AuthService.instance = new AuthService();
    }
    return AuthService.instance;
  }

  private constructor() {
    // Load user from localStorage on initialization
    const savedUser = localStorage.getItem('currentUser');
    if (savedUser) {
      try {
        this.currentUser = JSON.parse(savedUser);
      } catch (error) {
        localStorage.removeItem('currentUser');
      }
    }
  }

  getCurrentUser(): AuthUser | null {
    return this.currentUser;
  }

  private saveUser(user: AuthUser) {
    this.currentUser = user;
    localStorage.setItem('currentUser', JSON.stringify(user));
  }

  private clearUser() {
    this.currentUser = null;
    localStorage.removeItem('currentUser');
  }

  async hashPassword(password: string): Promise<string> {
    return bcrypt.hash(password, 10);
  }

  async verifyPassword(password: string, hash: string): Promise<boolean> {
    return bcrypt.compare(password, hash);
  }

  private getErrorMessage(error: any): string {
    // Handle duplicate key constraint violations
    if (error.code === '23505') {
      if (error.message.includes('email')) {
        return 'An account with this email already exists. Please use a different email or try logging in.';
      }
      if (error.message.includes('phone')) {
        return 'An account with this phone number already exists. Please use a different phone number or try logging in.';
      }
      return 'An account with these details already exists. Please check your information or try logging in.';
    }

    // Handle network/connection errors
    if (error.message?.includes('Failed to fetch') || error.name === 'TypeError') {
      return 'Unable to connect to the server. Please check your internet connection and try again.';
    }

    // Handle other database errors
    if (error.message) {
      return error.message;
    }

    return 'An unexpected error occurred. Please try again.';
  }

  async signupUser(userData: {
    name: string;
    email?: string;
    phone?: string;
    address: string;
    password: string;
  }): Promise<{ success: boolean; message: string; user?: AuthUser }> {
    try {
      const passwordHash = await this.hashPassword(userData.password);
      
      const { data, error } = await supabase
        .from('users')
        .insert({
          name: userData.name,
          email: userData.email || null,
          phone: userData.phone || null,
          address: userData.address,
          password_hash: passwordHash
        })
        .select()
        .single();

      if (error) {
        return { success: false, message: this.getErrorMessage(error) };
      }

      const user: AuthUser = {
        id: data.id,
        name: data.name,
        email: data.email,
        phone: data.phone,
        type: 'user'
      };

      this.saveUser(user);
      return { success: true, message: 'User registered successfully', user };
    } catch (error) {
      console.error('Signup error:', error);
      return { success: false, message: this.getErrorMessage(error) };
    }
  }

  async signupWorker(workerData: {
    name: string;
    email?: string;
    phone?: string;
    address: string;
    experience: number;
    speciality: string;
    password: string;
  }): Promise<{ success: boolean; message: string; user?: AuthUser }> {
    try {
      const passwordHash = await this.hashPassword(workerData.password);
      
      // Get or create profession
      const professionId = await professionService.getOrCreateProfession(
        workerData.speciality
      );
      
      const { data, error } = await supabase
        .from('workers')
        .insert({
          name: workerData.name,
          email: workerData.email || null,
          phone: workerData.phone || null,
          address: workerData.address,
          experience: workerData.experience,
          speciality: workerData.speciality,
          profession_id: professionId,
          password_hash: passwordHash
        })
        .select()
        .single();

      if (error) {
        return { success: false, message: this.getErrorMessage(error) };
      }

      const user: AuthUser = {
        id: data.id,
        name: data.name,
        email: data.email,
        phone: data.phone,
        type: 'worker'
      };

      this.saveUser(user);
      return { success: true, message: 'Worker registered successfully', user };
    } catch (error) {
      console.error('Worker signup error:', error);
      return { success: false, message: this.getErrorMessage(error) };
    }
  }

  async loginUser(contact: string, password: string): Promise<{ success: boolean; message: string; user?: AuthUser }> {
    try {
      const { data, error } = await supabase
        .from('users')
        .select('*')
        .or(`email.eq.${contact},phone.eq.${contact}`)
        .single();

      if (error || !data) {
        return { success: false, message: 'User not found. Please check your email/phone number or sign up.' };
      }

      const isValidPassword = await this.verifyPassword(password, data.password_hash);
      if (!isValidPassword) {
        return { success: false, message: 'Invalid password. Please try again.' };
      }

      const user: AuthUser = {
        id: data.id,
        name: data.name,
        email: data.email,
        phone: data.phone,
        type: 'user'
      };

      this.saveUser(user);
      return { success: true, message: 'Login successful', user };
    } catch (error) {
      console.error('User login error:', error);
      return { success: false, message: this.getErrorMessage(error) };
    }
  }

  async loginWorker(contact: string, password: string): Promise<{ success: boolean; message: string; user?: AuthUser }> {
    try {
      const { data, error } = await supabase
        .from('workers')
        .select('*')
        .or(`email.eq.${contact},phone.eq.${contact}`)
        .single();

      if (error || !data) {
        return { success: false, message: 'Worker not found. Please check your email/phone number or sign up.' };
      }

      const isValidPassword = await this.verifyPassword(password, data.password_hash);
      if (!isValidPassword) {
        return { success: false, message: 'Invalid password. Please try again.' };
      }

      const user: AuthUser = {
        id: data.id,
        name: data.name,
        email: data.email,
        phone: data.phone,
        type: 'worker'
      };

      this.saveUser(user);
      return { success: true, message: 'Login successful', user };
    } catch (error) {
      console.error('Worker login error:', error);
      return { success: false, message: this.getErrorMessage(error) };
    }
  }

  logout() {
    this.clearUser();
  }

  isAuthenticated(): boolean {
    return this.currentUser !== null;
  }

  isUser(): boolean {
    return this.currentUser?.type === 'user';
  }

  isWorker(): boolean {
    return this.currentUser?.type === 'worker';
  }
}

export const authService = AuthService.getInstance();