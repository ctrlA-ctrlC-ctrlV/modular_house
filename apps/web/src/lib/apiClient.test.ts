import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import axios from 'axios';
import type { GalleryItem } from './apiClient';

describe('ApiClient', () => {
  const mockRequest = vi.fn();
  const mockPost = vi.fn();
  const mockGet = vi.fn();
  const mockInterceptors = {
    request: { use: vi.fn() },
    response: { use: vi.fn() },
  };
  const mockDefaults = {
    headers: {
      common: {} as Record<string, string>,
    },
  };

  beforeEach(async () => {
    vi.resetModules();
    vi.clearAllMocks();
    
    // Reset mock state
    mockRequest.mockReset();
    mockPost.mockReset();
    mockGet.mockReset();
    mockInterceptors.request.use.mockReset();
    mockInterceptors.response.use.mockReset();
    mockDefaults.headers.common = {};

    // Mock axios.create
    vi.mocked(axios.create).mockReturnValue({
      request: mockRequest,
      post: mockPost,
      get: mockGet,
      interceptors: mockInterceptors,
      defaults: mockDefaults,
    } as never);
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  describe('Environment Configuration', () => {
    it('should use VITE_API_BASE_URL when available', async () => {
      await import('./apiClient');
      
      expect(axios.create).toHaveBeenCalledWith(
        expect.objectContaining({
          baseURL: expect.any(String),
          timeout: 30000,
        })
      );
    });

    it('should have correct default headers', async () => {
      await import('./apiClient');
      
      expect(axios.create).toHaveBeenCalledWith(
        expect.objectContaining({
          headers: {
            'Content-Type': 'application/json',
          },
        })
      );
    });
  });

  describe('Health Check', () => {
    it('should call health endpoint correctly', async () => {
      const mockResponse = { status: 'ok', time: '2023-01-01T00:00:00Z' };
      mockRequest.mockResolvedValueOnce({ data: mockResponse });
      
      const { apiClient } = await import('./apiClient');
      const result = await apiClient.getHealth();

      expect(mockRequest).toHaveBeenCalledWith({
        method: 'GET',
        url: '/health',
      });
      expect(result).toEqual(mockResponse);
    });
  });

  describe('Submission', () => {
    it('should submit enquiry with correct data', async () => {
      const mockResponse = { ok: true, id: 'test-id' };
      const enquiryData = { 
        firstName: 'Test', 
        lastName: 'User', 
        email: 'test@example.com',
        phone: '1234567890',
        consent: true
      };
      mockRequest.mockResolvedValueOnce({ data: mockResponse });
      
      const { apiClient } = await import('./apiClient');
      const result = await apiClient.submitEnquiry(enquiryData);

      expect(mockRequest).toHaveBeenCalledWith({
        method: 'POST',
        url: '/submissions/enquiry',
        data: enquiryData,
      });
      expect(result).toEqual(mockResponse);
    });
  });

  describe('Content API', () => {
    it('should fetch page by slug', async () => {
      const mockPage = { id: '1', slug: 'test-page', title: 'Test Page' };
      mockRequest.mockResolvedValueOnce({ data: mockPage });
      
      const { apiClient } = await import('./apiClient');
      const result = await apiClient.getPage('test-page');

      expect(mockRequest).toHaveBeenCalledWith({
        method: 'GET',
        url: '/content/pages/test-page',
      });
      expect(result).toEqual(mockPage);
    });

    it('should fetch FAQs', async () => {
      const mockFAQs = [{ id: '1', question: 'Test?', answer: 'Answer' }];
      mockRequest.mockResolvedValueOnce({ data: mockFAQs });
      
      const { apiClient } = await import('./apiClient');
      const result = await apiClient.getFAQs();

      expect(mockRequest).toHaveBeenCalledWith({
        method: 'GET',
        url: '/content/faqs',
        params: undefined,
      });
      expect(result).toEqual(mockFAQs);
    });

    it('should fetch gallery with filters', async () => {
      const mockGallery = { items: [], pagination: { page: 1, pageSize: 10, total: 0, totalPages: 0 } };
      mockRequest.mockResolvedValueOnce({ data: mockGallery });
      
      const { apiClient } = await import('./apiClient');
      const result = await apiClient.getGallery({ category: 'garden-room', page: 1 });

      expect(mockRequest).toHaveBeenCalledWith({
        method: 'GET',
        url: '/content/gallery',
        params: { category: 'garden-room', page: 1 },
      });
      expect(result).toEqual(mockGallery);
    });
  });

  describe('Admin Pages API', () => {
    it('should get all pages', async () => {
      const mockPages = [
        { id: '1', slug: 'home', title: 'Home Page' },
        { id: '2', slug: 'about', title: 'About Page' }
      ];
      mockRequest.mockResolvedValueOnce({ data: mockPages });
      
      const { apiClient } = await import('./apiClient');
      const result = await apiClient.getPages();

      expect(mockRequest).toHaveBeenCalledWith({
        method: 'GET',
        url: '/admin/pages',
      });
      expect(result).toEqual(mockPages);
    });

    it('should update a page', async () => {
      const mockUpdatedPage = { 
        id: '1', 
        slug: 'home', 
        title: 'Updated Home Page',
        heroHeadline: 'New Headline'
      };
      const updateData = { 
        title: 'Updated Home Page',
        heroHeadline: 'New Headline'
      };
      mockRequest.mockResolvedValueOnce({ data: mockUpdatedPage });
      
      const { apiClient } = await import('./apiClient');
      const result = await apiClient.updatePage('1', updateData);

      expect(mockRequest).toHaveBeenCalledWith({
        method: 'PUT',
        url: '/admin/pages/1',
        data: updateData,
      });
      expect(result).toEqual(mockUpdatedPage);
    });
  });

  describe('Admin Submissions API', () => {
    it('should get submissions with pagination', async () => {
      const mockResponse = {
        data: [
          { id: '1', payload: { name: 'Test' }, sourcePageSlug: 'contact', consentFlag: true, createdAt: '2023-01-01' }
        ],
        meta: {
          total: 1,
          page: 1,
          limit: 50,
          totalPages: 1
        }
      };
      mockRequest.mockResolvedValueOnce({ data: mockResponse });
      
      const { apiClient } = await import('./apiClient');
      const result = await apiClient.getSubmissions(1, 50);

      expect(mockRequest).toHaveBeenCalledWith({
        method: 'GET',
        url: '/admin/submissions',
        params: { page: 1, limit: 50 },
      });
      expect(result).toEqual(mockResponse);
    });

    it('should export submissions to CSV', async () => {
      const mockCsv = 'id,name,email\n1,Test,test@example.com';
      mockGet.mockResolvedValueOnce({ data: mockCsv });
      
      const { apiClient } = await import('./apiClient');
      const result = await apiClient.exportSubmissionsCsv();

      expect(mockGet).toHaveBeenCalledWith(
        '/admin/submissions/export.csv',
        { responseType: 'text' }
      );
      expect(result).toBe(mockCsv);
    });
  });

  describe('Authentication', () => {
    it('should set auth token correctly', async () => {
      const { apiClient } = await import('./apiClient');
      const token = 'test-token';
      
      apiClient.setAuthToken(token);

      expect(mockDefaults.headers.common.Authorization).toBe(`Bearer ${token}`);
    });

    it('should clear auth token correctly', async () => {
      const { apiClient } = await import('./apiClient');
      
      apiClient.setAuthToken('test-token');
      apiClient.clearAuthToken();

      expect(mockDefaults.headers.common.Authorization).toBeUndefined();
    });

    it('should login admin user', async () => {
      const mockToken = { token: 'jwt-token' };
      mockRequest.mockResolvedValueOnce({ data: mockToken });
      
      const { apiClient } = await import('./apiClient');
      const result = await apiClient.adminLogin('test@example.com', 'password');

      expect(mockRequest).toHaveBeenCalledWith({
        method: 'POST',
        url: '/admin/auth/login',
        data: { email: 'test@example.com', password: 'password' },
      });
      expect(result).toEqual(mockToken);
    });
  });

  describe('Error Handling', () => {
    it('should handle rate limit error', async () => {
      await import('./apiClient');
      const [, errorCallback] = mockInterceptors.response.use.mock.calls[0];
      
      const error = {
        response: {
          status: 429,
          headers: { 'retry-after': '60' },
          data: {}
        }
      };
      
      expect(() => errorCallback(error)).toThrow('Rate limit exceeded');
      try {
        errorCallback(error);
      } catch (e) {
        expect(e).toHaveProperty('status', 429);
      }
    });

    it('should handle API error with message', async () => {
      await import('./apiClient');
      const [, errorCallback] = mockInterceptors.response.use.mock.calls[0];
      
      const error = {
        response: {
          status: 400,
          data: { error: 'Bad Request' }
        }
      };
      
      expect(() => errorCallback(error)).toThrow('Bad Request');
      try {
        errorCallback(error);
      } catch (e) {
        expect(e).toHaveProperty('status', 400);
      }
    });

    it('should handle API error without message', async () => {
      await import('./apiClient');
      const [, errorCallback] = mockInterceptors.response.use.mock.calls[0];
      
      const error = {
        message: 'Some error',
        response: {
          status: 500,
          data: {}
        }
      };
      
      expect(() => errorCallback(error)).toThrow('HTTP 500: Some error');
    });

    it('should handle network timeout', async () => {
      await import('./apiClient');
      const [, errorCallback] = mockInterceptors.response.use.mock.calls[0];
      
      const error = {
        code: 'ECONNABORTED',
        message: 'Timeout'
      };
      
      expect(() => errorCallback(error)).toThrow('Request timeout');
    });

    it('should handle generic network error', async () => {
      await import('./apiClient');
      const [, errorCallback] = mockInterceptors.response.use.mock.calls[0];
      
      const error = {
        message: 'Network Error'
      };
      
      expect(() => errorCallback(error)).toThrow('Network Error');
    });

    it('should handle network error without message', async () => {
      await import('./apiClient');
      const [, errorCallback] = mockInterceptors.response.use.mock.calls[0];
      
      const error = {};
      
      expect(() => errorCallback(error)).toThrow('Network error');
    });

    it('should pass through successful response', async () => {
      await import('./apiClient');
      const [successCallback] = mockInterceptors.response.use.mock.calls[0];
      
      const response = { data: 'success' };
      expect(successCallback(response)).toBe(response);
    });

    it('should pass through request config', async () => {
      await import('./apiClient');
      const [successCallback] = mockInterceptors.request.use.mock.calls[0];
      
      const config = { method: 'get', url: '/test' };
      const result = successCallback(config);
      
      expect(result).toBe(config);
    });

    it('should handle request error', async () => {
      await import('./apiClient');
      const [, errorCallback] = mockInterceptors.request.use.mock.calls[0];
      
      const error = new Error('Request error');
      await expect(errorCallback(error)).rejects.toThrow('Request error');
    });
  });

  describe('Admin API', () => {
    it('should create gallery item', async () => {
      const mockItem = { id: '1', title: 'Test' };
      const inputData: Omit<GalleryItem, 'id' | 'createdAt' | 'updatedAt'> = { 
        title: 'Test', 
        category: 'garden-room',
        imageUrl: 'test.jpg',
        altText: 'Test',
        publishStatus: 'DRAFT'
      };
      mockRequest.mockResolvedValueOnce({ data: mockItem });
      
      const { apiClient } = await import('./apiClient');
      const result = await apiClient.createGalleryItem(inputData);

      expect(mockRequest).toHaveBeenCalledWith({
        method: 'POST',
        url: '/admin/gallery',
        data: inputData,
      });
      expect(result).toEqual(mockItem);
    });

    it('should update gallery item', async () => {
      const mockItem = { id: '1', title: 'Updated' };
      const updateData = { title: 'Updated' };
      mockRequest.mockResolvedValueOnce({ data: mockItem });
      
      const { apiClient } = await import('./apiClient');
      const result = await apiClient.updateGalleryItem('1', updateData);

      expect(mockRequest).toHaveBeenCalledWith({
        method: 'PATCH',
        url: '/admin/gallery/1',
        data: updateData,
      });
      expect(result).toEqual(mockItem);
    });

    it('should delete gallery item', async () => {
      mockRequest.mockResolvedValueOnce({ data: {} });
      
      const { apiClient } = await import('./apiClient');
      await apiClient.deleteGalleryItem('1');

      expect(mockRequest).toHaveBeenCalledWith({
        method: 'DELETE',
        url: '/admin/gallery/1',
      });
    });

    it('should get redirects', async () => {
      const mockRedirects = [{ id: '1', sourceSlug: 'old', destinationUrl: 'new' }];
      mockRequest.mockResolvedValueOnce({ data: mockRedirects });
      
      const { apiClient } = await import('./apiClient');
      const result = await apiClient.getRedirects();

      expect(mockRequest).toHaveBeenCalledWith({
        method: 'GET',
        url: '/admin/redirects',
      });
      expect(result).toEqual(mockRedirects);
    });

    it('should create redirect', async () => {
      const mockRedirect = { id: '1', sourceSlug: 'old', destinationUrl: 'new' };
      const inputData = { sourceSlug: 'old', destinationUrl: 'new', active: true };
      mockRequest.mockResolvedValueOnce({ data: mockRedirect });
      
      const { apiClient } = await import('./apiClient');
      const result = await apiClient.createRedirect(inputData);

      expect(mockRequest).toHaveBeenCalledWith({
        method: 'POST',
        url: '/admin/redirects',
        data: inputData,
      });
      expect(result).toEqual(mockRedirect);
    });

    it('should update redirect', async () => {
      const mockRedirect = { id: '1', sourceSlug: 'updated' };
      const updateData = { sourceSlug: 'updated' };
      mockRequest.mockResolvedValueOnce({ data: mockRedirect });
      
      const { apiClient } = await import('./apiClient');
      const result = await apiClient.updateRedirect('1', updateData);

      expect(mockRequest).toHaveBeenCalledWith({
        method: 'PATCH',
        url: '/admin/redirects/1',
        data: updateData,
      });
      expect(result).toEqual(mockRedirect);
    });

    it('should delete redirect', async () => {
      mockRequest.mockResolvedValueOnce({ data: {} });
      
      const { apiClient } = await import('./apiClient');
      await apiClient.deleteRedirect('1');

      expect(mockRequest).toHaveBeenCalledWith({
        method: 'DELETE',
        url: '/admin/redirects/1',
      });
    });

    it('should upload image', async () => {
      const mockResponse = { url: '/uploads/test.jpg' };
      mockPost.mockResolvedValueOnce({ data: mockResponse });
      
      const { apiClient } = await import('./apiClient');
      const file = new File(['test'], 'test.jpg', { type: 'image/jpeg' });
      const result = await apiClient.uploadImage(file);

      expect(mockPost).toHaveBeenCalledWith(
        '/admin/uploads/image',
        expect.any(FormData),
        expect.objectContaining({
          headers: { 'Content-Type': 'multipart/form-data' },
        })
      );
      expect(result).toBe(mockResponse.url);
    });
  });

  describe('Utility Methods', () => {
    it('should return base URL', async () => {
      const { apiClient } = await import('./apiClient');
      
      const baseURL = apiClient.getBaseURL();
      expect(baseURL).toBeTruthy();
      expect(typeof baseURL).toBe('string');
    });
  });
});

vi.mock('axios');