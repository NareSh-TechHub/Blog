import { Component, OnDestroy, OnInit } from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import { Observable, Subscription } from 'rxjs';
import { BlogPostService } from '../services/blog-post.service';
import { BlogPost } from '../models/blog-post.model';
import { CategoryService } from '../../category/services/category.service';
import { Category } from '../../category/models/category.model';
import { UpdateBlogPost } from '../models/update-blog-post-model';
import { firstValueFrom } from 'rxjs';
import { environment } from 'src/environments/environment';

@Component({
  selector: 'app-edit-blogpost',
  templateUrl: './edit-blogpost.component.html',
  styleUrls: ['./edit-blogpost.component.css']
})
export class EditBlogpostComponent implements OnInit,OnDestroy {
  id : string| null = null;
  model? : BlogPost;
  categories$? : Observable<Category[]>;
  selectedCategories? : string[];
  canDeletePost = false;
  featuredImageUploading = false;
  featuredImageError = '';

  get featuredImagePreviewUrl(): string {
    const imageUrl = this.model?.featuredImageUrl ?? '';
    return imageUrl.startsWith('/') && !imageUrl.startsWith('//')
      ? `${environment.apiBaseUrl}${imageUrl}`
      : imageUrl;
  }

  routeSubscription? : Subscription;
  updateBlogPostSubscription ? : Subscription;
  getBlogPostSubscription ? : Subscription;
  deleteBlogPostSubscription ? : Subscription;

  constructor(private route : ActivatedRoute,
    private blogPostService : BlogPostService,
    private categoryService : CategoryService,
    private router : Router
  ){

  }
  
  ngOnInit(): void {
    this.categories$ = this.categoryService.getCategories();
    this.canDeletePost = this.route.snapshot.data['canDeletePosts'] === true;

    this.routeSubscription = this.route.paramMap
    .subscribe({
      next : (params) => {
       this.id = params.get('id');

       //Get BlogPost from API based on Id
       if(this.id)
       {
        this.getBlogPostSubscription = this.blogPostService.getBlogPostById(this.id).subscribe({
          next : (response) => {
            this.model = response;

            //Mapping the categories associated with Blog post with local variable
            this.selectedCategories = response.categories.map(x=>x.id);
          }
        })
       }
      }
    });
  }

  onFormSubmit(): void {
    if(this.featuredImageUploading)
    {
      return;
    }

    if(this.model && this.id)
    {
      var updatedBlogPost : UpdateBlogPost = {
        content : this.model.content,
        featuredImageUrl : this.model.featuredImageUrl,
        publishedDate : this.model.publishedDate,
        isVisible : this.model.isVisible,
        shortDescription : this.model.shortDescription,
        title : this.model.title,
        urlHandle : this.model.urlHandle,
        categories : this.selectedCategories ?? []
      }

      this.updateBlogPostSubscription = this.blogPostService.updateBlogPost(this.id,updatedBlogPost).subscribe({
        next : (response) => {
          this.navigateToPostList();
        }
      })
    }
  }

  async onFeaturedImageSelected(event: Event): Promise<void> {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    input.value = '';

    if (!file || !this.model) {
      return;
    }

    this.featuredImageError = '';
    if (file.type && !file.type.startsWith('image/')) {
      this.featuredImageError = 'Choose an image file.';
      return;
    }

    if (file.size > 10 * 1024 * 1024) {
      this.featuredImageError = 'Images must be 10 MB or smaller.';
      return;
    }

    this.featuredImageUploading = true;
    try {
      const response = await firstValueFrom(this.blogPostService.uploadImage(file));
      this.model.featuredImageUrl = response.url;
    } catch (error) {
      console.error('Unable to upload the featured image.', error);
      this.featuredImageError = 'The featured image could not be uploaded. Use a valid JPEG, PNG, GIF, or WebP image.';
    } finally {
      this.featuredImageUploading = false;
    }
  }

  onDelete() : void {
    if(this.id && this.canDeletePost && !this.featuredImageUploading){
      this.deleteBlogPostSubscription = this.blogPostService.deleteBlogPost(this.id).subscribe({
        next : (response) => {
          this.navigateToPostList();
        }
      });
    }
    
  }

  private navigateToPostList(): void {
    this.router.navigateByUrl(this.route.snapshot.data['postListUrl'] ?? '/admin/blogposts');
  }


  ngOnDestroy(): void {
    this.routeSubscription?.unsubscribe();
    this.updateBlogPostSubscription?.unsubscribe();
    this.getBlogPostSubscription?.unsubscribe();
    this.deleteBlogPostSubscription?.unsubscribe();
  }

}
