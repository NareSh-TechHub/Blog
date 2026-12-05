import { Component, ElementRef, HostListener, OnDestroy, OnInit, ViewChild } from '@angular/core';
import { ActivatedRoute } from '@angular/router';
import { AddBlogPost } from '../models/add-blog-post.model';
import { BlogPostService } from '../services/blog-post.service';
import { Router } from '@angular/router';
import { CategoryService } from '../../category/services/category.service';
import { Category } from '../../category/models/category.model';
import { Observable } from 'rxjs';
import { firstValueFrom } from 'rxjs';
import type { Editor } from '@tiptap/core';
import { environment } from 'src/environments/environment';

@Component({
  selector: 'app-add-blogpost',
  templateUrl: './add-blogpost.component.html',
  styleUrls: ['./add-blogpost.component.css']
})
export class AddBlogpostComponent implements OnInit, OnDestroy {
  model : AddBlogPost;
  categories$ ? : Observable<Category[]>;
  contentEditorOpen = false;
  editorError = '';
  editor?: Editor;
  imageUploadCount = 0;
  featuredImageUploading = false;
  featuredImageError = '';

  get featuredImagePreviewUrl(): string {
    const imageUrl = this.model.featuredImageUrl;
    return imageUrl.startsWith('/') && !imageUrl.startsWith('//')
      ? `${environment.apiBaseUrl}${imageUrl}`
      : imageUrl;
  }

  @ViewChild('editorHost')
  set editorHost(host: ElementRef<HTMLDivElement> | undefined) {
    if (host) {
      this.createEditor(host.nativeElement);
    } else {
      this.destroyEditor();
    }
  }

  constructor(private blogpostSerive : BlogPostService,
    private router : Router,
    private route: ActivatedRoute,
    private categoryService : CategoryService){
    this.model = {
      title : '',
      shortDescription : '',
      featuredImageUrl : '',
      urlHandle : '',
      content : '',
      publishedDate : new Date(),
      isVisible : true,
      categories : []
    }
  }

  ngOnInit(): void {
    this.categories$ = this.categoryService.getCategories();
  }

  onFormSubmit() : void {
    if (this.featuredImageUploading) {
      return;
    }

    this.syncContentFromEditor();
    this.blogpostSerive.createBlogPost(this.model)
    .subscribe({
      next : (response) => {
        this.router.navigateByUrl(this.route.snapshot.data['postListUrl'] ?? '/admin/blogposts');
      }
    });
  }

  async onFeaturedImageSelected(event: Event): Promise<void> {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    input.value = '';

    if (!file) {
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
      const response = await firstValueFrom(this.blogpostSerive.uploadImage(file));
      this.model.featuredImageUrl = response.url;
    } catch (error) {
      console.error('Unable to upload the featured image.', error);
      this.featuredImageError = 'The featured image could not be uploaded. Use a valid JPEG, PNG, GIF, or WebP image.';
    } finally {
      this.featuredImageUploading = false;
    }
  }

  openContentEditor(): void {
    this.editorError = '';
    this.contentEditorOpen = true;
  }

  closeContentEditor(): void {
    if (this.imageUploadCount > 0) {
      return;
    }

    this.syncContentFromEditor();
    this.contentEditorOpen = false;
  }

  toggleHeading(level: 2 | 3 | 4 | 5 | 6): void {
    const editor = this.editor;
    if (!editor) {
      return;
    }

    const range = this.getCurrentTextBlockRange();
    const chain = editor.chain().focus();
    if (range) {
      chain.setTextSelection(range);
    }
    chain.toggleHeading({ level }).run();
  }

  setParagraph(): void {
    const editor = this.editor;
    if (!editor) {
      return;
    }

    const range = this.getCurrentTextBlockRange();
    const chain = editor.chain().focus();
    if (range) {
      chain.setTextSelection(range);
    }
    chain.setParagraph().run();
  }

  toggleBold(): void {
    this.editor?.chain().focus().toggleBold().run();
  }

  toggleItalic(): void {
    this.editor?.chain().focus().toggleItalic().run();
  }

  toggleStrike(): void {
    this.editor?.chain().focus().toggleStrike().run();
  }

  toggleBulletList(): void {
    this.editor?.chain().focus().toggleBulletList().run();
  }

  toggleOrderedList(): void {
    this.editor?.chain().focus().toggleOrderedList().run();
  }

  insertTable(): void {
    this.editor?.chain().focus().insertTable({ rows: 3, cols: 3, withHeaderRow: true }).run();
  }

  addTableRow(): void {
    this.editor?.chain().focus().addRowAfter().run();
  }

  deleteTableRow(): void {
    this.editor?.chain().focus().deleteRow().run();
  }

  addTableColumn(): void {
    this.editor?.chain().focus().addColumnAfter().run();
  }

  deleteTableColumn(): void {
    this.editor?.chain().focus().deleteColumn().run();
  }

  mergeTableCells(): void {
    this.editor?.chain().focus().mergeCells().run();
  }

  splitTableCell(): void {
    this.editor?.chain().focus().splitCell().run();
  }

  addLink(): void {
    if (!this.editor) {
      return;
    }

    const currentHref = this.editor.getAttributes('link')['href'] as string | undefined;
    const href = window.prompt('Enter the link URL', currentHref ?? '')?.trim();
    if (href === undefined) {
      return;
    }

    if (!href) {
      this.editor.chain().focus().extendMarkRange('link').unsetLink().run();
      return;
    }

    if (!this.isSafeUrl(href, true)) {
      this.editorError = 'Enter a valid http, https, mailto, or site-relative URL.';
      return;
    }

    this.editorError = '';
    this.editor.chain().focus().extendMarkRange('link')
      .setLink({ href })
      .run();
  }

  addImage(): void {
    if (!this.editor) {
      return;
    }

    const src = window.prompt('Enter the image URL')?.trim();
    if (!src) {
      return;
    }

    if (!this.isSafeUrl(src, false)) {
      this.editorError = 'Enter a valid http, https, or site-relative image URL.';
      return;
    }

    const alt = window.prompt('Enter alternative text for the image')?.trim() ?? '';
    this.editorError = '';
    this.editor.chain().focus().setImage({ src, alt }).run();
  }

  onImageFileSelected(event: Event): void {
    const input = event.target as HTMLInputElement;
    if (input.files?.length) {
      void this.uploadAndInsertImages(Array.from(input.files));
      input.value = '';
    }
  }

  private async uploadAndInsertImages(files: File[]): Promise<void> {
    const editor = this.editor;
    if (!editor) {
      return;
    }

    const validFiles = files.filter(file => !file.type || file.type.startsWith('image/'));
    if (validFiles.length !== files.length) {
      this.editorError = 'Only image files can be inserted.';
    }
    if (!validFiles.length) {
      return;
    }

    this.imageUploadCount += validFiles.length;
    try {
      const results = await Promise.allSettled(validFiles.map(async file => {
        const response = await firstValueFrom(this.blogpostSerive.uploadImage(file));
        return {
          type: 'image',
          attrs: {
            src: new URL(response.url, `${environment.apiBaseUrl}/`).toString(),
            alt: file.name
          }
        };
      }));

      if (this.editor !== editor) {
        return;
      }

      const uploadedImages = results
        .filter((result): result is PromiseFulfilledResult<{ type: string; attrs: { src: string; alt: string } }> =>
          result.status === 'fulfilled')
        .map(result => result.value);
      const failures = results.filter(
        (result): result is PromiseRejectedResult => result.status === 'rejected'
      );

      if (uploadedImages.length) {
        editor.chain().focus().insertContent(uploadedImages).run();
      }

      if (failures.length) {
        failures.forEach(failure => console.error('Unable to upload a blog post image.', failure.reason));
        this.editorError = 'One or more images could not be uploaded. Check your connection and try again.';
      } else {
        this.editorError = '';
      }
    } finally {
      this.imageUploadCount -= validFiles.length;
    }
  }

  @HostListener('document:keydown.escape')
  onEscapeKeydown(): void {
    if (this.contentEditorOpen) {
      this.closeContentEditor();
    }
  }

  ngOnDestroy(): void {
    this.destroyEditor();
  }

  private async createEditor(element: HTMLDivElement): Promise<void> {
    this.destroyEditor();

    try {
      const [
        { Editor },
        { Extension },
        { Plugin },
        { default: Image },
        { default: Link },
        { default: StarterKit },
        { default: Table },
        { default: TableRow },
        { default: TableHeader },
        { default: TableCell }
      ] =
        await Promise.all([
          import('@tiptap/core'),
          import('@tiptap/core'),
          import('@tiptap/pm/state'),
          import('@tiptap/extension-image'),
          import('@tiptap/extension-link'),
          import('@tiptap/starter-kit'),
          import('@tiptap/extension-table'),
          import('@tiptap/extension-table-row'),
          import('@tiptap/extension-table-header'),
          import('@tiptap/extension-table-cell')
        ]);

      if (!this.contentEditorOpen || !element.isConnected) {
        return;
      }

      this.editor = new Editor({
        element,
        extensions: [
          StarterKit.configure({ heading: { levels: [2, 3, 4, 5, 6] } }),
          Link.configure({
            openOnClick: false,
            HTMLAttributes: { target: '_blank', rel: 'noopener noreferrer' }
          }),
          Image.configure({ allowBase64: false }),
          Table,
          TableRow,
          TableHeader,
          TableCell,
          Extension.create({
            name: 'imageClipboardUpload',
            addOptions: () => ({
              onFiles: (files: File[]) => void this.uploadAndInsertImages(files)
            }),
            addProseMirrorPlugins() {
              const onFiles = this.options.onFiles as (files: File[]) => void;
              const getImageFiles = (
                items: DataTransferItemList | null,
                fileList: FileList | null
              ): File[] => {
                const itemFiles = items
                  ? Array.from(items)
                    .map(item => item.getAsFile())
                    .filter((file): file is File => file !== null)
                  : [];
                const files = itemFiles.length ? itemFiles : fileList ? Array.from(fileList) : [];
                return files.filter(file => file.type.startsWith('image/'));
              };

              return [new Plugin({
                props: {
                  handlePaste: (_view, event) => {
                    const files = getImageFiles(
                      event.clipboardData?.items ?? null,
                      event.clipboardData?.files ?? null
                    );
                    if (!files.length) {
                      return false;
                    }
                    event.preventDefault();
                    onFiles(files);
                    return true;
                  },
                  handleDrop: (_view, event) => {
                    const files = getImageFiles(
                      event.dataTransfer?.items ?? null,
                      event.dataTransfer?.files ?? null
                    );
                    if (!files.length) {
                      return false;
                    }
                    event.preventDefault();
                    onFiles(files);
                    return true;
                  }
                }
              })];
            }
          })
        ],
        content: this.model.content || '<p></p>',
        onUpdate: ({ editor }) => {
          this.model.content = editor.getHTML();
          this.editorError = '';
        }
      });
    } catch (error) {
      console.error('Unable to load the TipTap editor.', error);
      if (this.contentEditorOpen && element.isConnected) {
        this.editorError = 'The editor could not be loaded. Please try again.';
      }
    }
  }

  private destroyEditor(): void {
    this.editor?.destroy();
    this.editor = undefined;
  }

  private syncContentFromEditor(): void {
    if (this.editor) {
      this.model.content = this.editor.getHTML();
    }
  }

  private getCurrentTextBlockRange(): { from: number; to: number } | undefined {
    const head = this.editor?.state.selection.$head;
    if (!head?.parent.isTextblock) {
      return undefined;
    }

    return { from: head.start(), to: head.end() };
  }

  private isSafeUrl(value: string, allowMailto: boolean): boolean {
    if (value.startsWith('/') && !value.startsWith('//')) {
      return true;
    }

    try {
      const protocol = new URL(value, window.location.origin).protocol;
      return protocol === 'http:' || protocol === 'https:' ||
        (allowMailto && protocol === 'mailto:');
    } catch {
      return false;
    }
  }

}
