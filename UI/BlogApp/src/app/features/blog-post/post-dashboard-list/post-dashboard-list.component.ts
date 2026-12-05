import { Component, OnInit } from '@angular/core';
import { ActivatedRoute } from '@angular/router';
import { BlogPost } from '../models/blog-post.model';
import { BlogPostService } from '../services/blog-post.service';

@Component({
  selector: 'app-post-dashboard-list',
  templateUrl: './post-dashboard-list.component.html',
  styleUrls: ['./post-dashboard-list.component.css']
})
export class PostDashboardListComponent implements OnInit {
  posts: BlogPost[] = [];
  dashboardRoot = '/admin';
  isAdminDashboard = false;
  isLoading = true;
  errorMessage = '';
  deletingPostIds = new Set<string>();

  constructor(
    private blogPostService: BlogPostService,
    private route: ActivatedRoute
  ) {}

  ngOnInit(): void {
    const dashboardData = this.route.parent?.snapshot.data;
    this.dashboardRoot = dashboardData?.['dashboardRoot'] ?? '/admin';
    this.isAdminDashboard = dashboardData?.['isAdminDashboard'] === true;
    this.loadPosts();
  }

  onDelete(post: BlogPost): void {
    if (!this.isAdminDashboard || this.deletingPostIds.has(post.id) ||
        !window.confirm(`Delete "${post.title}"?`)) {
      return;
    }

    this.deletingPostIds.add(post.id);
    this.blogPostService.deleteBlogPost(post.id).subscribe({
      next: () => {
        this.posts = this.posts.filter(item => item.id !== post.id);
        this.deletingPostIds.delete(post.id);
      },
      error: error => {
        console.error('Unable to delete the blog post.', error);
        this.errorMessage = 'The post could not be deleted. Please try again.';
        this.deletingPostIds.delete(post.id);
      }
    });
  }

  private loadPosts(): void {
    this.blogPostService.getAllBlogPosts().subscribe({
      next: posts => {
        this.posts = posts;
        this.isLoading = false;
      },
      error: error => {
        console.error('Unable to load blog posts.', error);
        this.errorMessage = 'Posts could not be loaded. Please try again.';
        this.isLoading = false;
      }
    });
  }
}
