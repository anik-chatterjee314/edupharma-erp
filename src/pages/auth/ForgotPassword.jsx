import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft, Mail, AlertCircle } from 'lucide-react';
import { Button } from '../../components/ui';

const ForgotPassword = () => {
  const [email, setEmail] = useState('');
  const [loading, setLoading] = useState(false);
  const [success, setSuccess] = useState(false);
  const [resultMessage, setResultMessage] = useState('');
  const [emailConfigured, setEmailConfigured] = useState(true);
  const [error, setError] = useState('');

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const res = await fetch('/api/auth/forgot-password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: email.trim() }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.message || 'Failed to send reset link');
      }
      setResultMessage(data.message || 'If an account exists with this email, a password reset link has been sent.');
      setEmailConfigured(data.emailConfigured !== false);
      setSuccess(true);
    } catch (err) {
      setError(err.message || 'Something went wrong. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div>
      <div className="mb-6 text-center">
        <h3 className="text-xl font-semibold text-gray-900">Reset your password</h3>
        <p className="text-sm text-gray-500 mt-2">
          Enter your registered email address and we'll send you a link to reset your password.
        </p>
      </div>

      {success ? (
        <div className="text-center">
          <div className={`mx-auto flex items-center justify-center h-12 w-12 rounded-full mb-4 ${emailConfigured ? 'bg-emerald-100' : 'bg-amber-100'}`}>
            {emailConfigured ? (
              <Mail className="h-6 w-6 text-emerald-600" />
            ) : (
              <AlertCircle className="h-6 w-6 text-amber-600" />
            )}
          </div>
          <p className="text-sm font-medium text-gray-900 mb-1">
            {emailConfigured ? 'Check your email' : 'Email setup pending'}
          </p>
          <p className="text-sm text-gray-500 mb-6">{resultMessage}</p>
          <Link to="/login" className="text-sm font-medium text-primary-600 hover:text-primary-500 flex items-center justify-center">
            <ArrowLeft className="w-4 h-4 mr-1" /> Back to log in
          </Link>
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="space-y-5">
          {error && (
            <div className="bg-red-50 border border-red-200 text-red-600 text-sm px-4 py-3 rounded-lg">
              {error}
            </div>
          )}

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              Email Address
            </label>
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-500 focus:border-primary-500 outline-none transition-shadow"
              placeholder="Enter your registered email"
            />
          </div>

          <Button type="submit" variant="primary" className="w-full" loading={loading}>
            Send reset link
          </Button>

          <div className="text-center mt-4">
            <Link to="/login" className="text-sm font-medium text-gray-600 hover:text-gray-900 flex items-center justify-center">
              <ArrowLeft className="w-4 h-4 mr-1" /> Back to log in
            </Link>
          </div>
        </form>
      )}
    </div>
  );
};

export default ForgotPassword;
