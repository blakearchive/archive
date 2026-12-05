import { Component, Input } from '@angular/core';
import { CommonModule } from '@angular/common';
import { HighlightPipe } from '../pipes/highlight.pipe';
import { MarkdownPipe } from '../pipes/markdown.pipe';
import { CopyInfoDlComponent } from './copy-info-dl.component';

/**
 * What the Archive records about a copy: title, origination, imprint, dates,
 * physical details, provenance and present location (AngularJS
 * <copy-information>). It is the "Copy Information" tab of a copy page and the
 * overlay opened from the copy's name in the banner; the reading view and the
 * search results show it too.
 *
 *   <app-copy-information [copy]="bds.copy" [object]="bds.object"></app-copy-information>
 *   <app-copy-information [copy]="selectedCopy" [highlight]="searchPhrase"></app-copy-information>
 *
 * - copy: the copy, as BlakeDataService gives it (copy.source parsed).
 * - object: only needed when the copy is a virtual group (copy.virtual), whose
 *   objects each carry their own record: the information shown is then the
 *   object's. An object may also be passed as "copy"; it has no "virtual", so
 *   its own source is used.
 * - highlight: a search phrase to mark in the text.
 */
@Component({
  selector: 'app-copy-information',
  standalone: true,
  imports: [CommonModule, HighlightPipe, MarkdownPipe, CopyInfoDlComponent],
  // Spaces between elements count where the stylesheet lays them out inline.
  preserveWhitespaces: true,
  template: `
    <div class="row">
        <div class="col-sm-6">
            <h3>Information</h3>
            <dl>

                <dt>Title</dt>
                <dd [innerHTML]="trim(source?.objdescid?.objtitle?.title?.['#text']) | markdown | highlight:highlight"></dd>
                <div *ngIf="source?.objdescid?.objtitle?.title?.note" class="indent-dl">
                    <dt><li style="margin-left:90%"></li></dt>
                    <dd [innerHTML]="trim(source.objdescid.objtitle.title.note['#text']) | markdown | highlight:highlight"></dd>
                </div>

                <div *ngFor="let origination of getOrigination(); trackBy: trackByIndex">
                    <dt>Origination</dt>
                    <dd><span [innerHTML]="trim(origination?.['#text']) | markdown | highlight:highlight"></span>: <span [innerHTML]="getOriginationRole(origination?.role) | markdown | highlight:highlight"></span></dd>
                    <div *ngIf="origination?.note" class="indent-dl">
                        <dt><li style="margin-left:90%"></li></dt>
                        <dd [innerHTML]="trim(origination.note['#text']) | markdown | highlight:highlight"></dd>
                    </div>
                </div>

                <span style="float:left;margin-left:-61px; color:#b0afaf" *ngIf="source?.objdescid?.imprint">IMPRINT</span>
                <div style="border-left:1px solid #b0afaf">
                <app-copy-info-dl dt="Publisher" [highlight]="highlight" [infoObject]="source?.objdescid?.imprint?.publisher"></app-copy-info-dl>

                <app-copy-info-dl dt="Place of Publication" [highlight]="highlight" [infoObject]="source?.objdescid?.imprint?.pubplace"></app-copy-info-dl>

                <app-copy-info-dl dt="Date" [highlight]="highlight" [infoObject]="source?.objdescid?.imprint?.date"></app-copy-info-dl>
                </div>

                <app-copy-info-dl dt="Composition Date" [highlight]="highlight" [infoObject]="source?.objdescid?.compdate"></app-copy-info-dl>

                <app-copy-info-dl *ngIf="source?.objinfo?.printdate" dt="Print Date" [highlight]="highlight" [infoObject]="source.objinfo.printdate"></app-copy-info-dl>

                <app-copy-info-dl dt="Number of Objects" [highlight]="highlight" [infoObject]="source?.objinfo?.numberobj"></app-copy-info-dl>

                <app-copy-info-dl dt="Object Order" [highlight]="highlight" [infoObject]="source?.objinfo?.objorder"></app-copy-info-dl>

                <app-copy-info-dl dt="Object Size" [highlight]="highlight" [infoObject]="source?.objinfo?.objsize"></app-copy-info-dl>

                <app-copy-info-dl dt="Number of Leaves" [highlight]="highlight" [infoObject]="source?.objinfo?.numberleaves"></app-copy-info-dl>

                <app-copy-info-dl dt="Leaf Size" [highlight]="highlight" [infoObject]="source?.objinfo?.leafsize"></app-copy-info-dl>

                <app-copy-info-dl dt="Medium" [highlight]="highlight" [infoObject]="source?.objinfo?.medium"></app-copy-info-dl>

                <!-- A copy in two media lists them as medium[0] and medium[1]. -->
                <app-copy-info-dl *ngIf="source?.objinfo?.medium?.[0]" dt="Medium" [highlight]="highlight" [infoObject]="source.objinfo.medium[0]"></app-copy-info-dl>

                <app-copy-info-dl *ngIf="source?.objinfo?.medium?.[1]" dt="Medium" [highlight]="highlight" [infoObject]="source.objinfo.medium[1]"></app-copy-info-dl>

                <app-copy-info-dl dt="Printing Style" [highlight]="highlight" [infoObject]="source?.objinfo?.printingstyle"></app-copy-info-dl>

                <app-copy-info-dl dt="Ink Color" [highlight]="highlight" [infoObject]="source?.objinfo?.inkcolor"></app-copy-info-dl>

                <app-copy-info-dl dt="Support" [highlight]="highlight" [infoObject]="source?.objinfo?.support"></app-copy-info-dl>

                <app-copy-info-dl dt="Watermark" [highlight]="highlight" [infoObject]="source?.objinfo?.watermark"></app-copy-info-dl>

                <app-copy-info-dl dt="Etched Numbers" [highlight]="highlight" [infoObject]="source?.objinfo?.etchednumbers"></app-copy-info-dl>

                <app-copy-info-dl dt="Penned Numbers" [highlight]="highlight" [infoObject]="source?.objinfo?.pennednumbers"></app-copy-info-dl>

                <app-copy-info-dl dt="Frame Lines" [highlight]="highlight" [infoObject]="source?.objinfo?.framelines"></app-copy-info-dl>

                <app-copy-info-dl dt="Binding" [highlight]="highlight" [infoObject]="source?.objinfo?.binding"></app-copy-info-dl>

                <app-copy-info-dl dt="Stab Holes" [highlight]="highlight" [infoObject]="source?.objinfo?.stabholes"></app-copy-info-dl>

                <app-copy-info-dl dt="Postmark" [highlight]="highlight" [infoObject]="source?.objinfo?.postmark"></app-copy-info-dl>

                <app-copy-info-dl dt="Seal" [highlight]="highlight" [infoObject]="source?.objinfo?.sealDesc"></app-copy-info-dl>

                <app-copy-info-dl dt="Addressee" [highlight]="highlight" [infoObject]="source?.objinfo?.addressee"></app-copy-info-dl>

                <app-copy-info-dl dt="Place" [highlight]="highlight" [infoObject]="source?.objinfo?.placeLet"></app-copy-info-dl>

            </dl>
        </div>

        <div class="col-sm-6">
            <h3>Provenance</h3>
            <dl>
                <app-copy-info-dl dt="Name" [highlight]="highlight" [infoObject]="source?.provenance?.name"></app-copy-info-dl>
                <app-copy-info-dl dt="Date" [highlight]="highlight" [infoObject]="source?.provenance?.date"></app-copy-info-dl>
                <app-copy-info-dl dt="Dealer" [highlight]="highlight" [infoObject]="source?.provenance?.dealer"></app-copy-info-dl>
                <app-copy-info-dl dt="Price" [highlight]="highlight" [infoObject]="source?.provenance?.price"></app-copy-info-dl>
            <div *ngIf="!source?.provenance?.note?.[0]">
                <dt><li style="margin-left:90%"></li></dt>
                <dd><span [innerHTML]="trim(source?.provenance?.note?.['#text']) | markdown | highlight:highlight"></span></dd>
            </div>
            <ng-container *ngIf="source?.provenance?.note?.[0]">
            <div *ngFor="let note of source.provenance.note">
                <dt><li style="margin-left:90%"></li></dt>
                <dd><span [innerHTML]="trim(note['#text']) | markdown | highlight:highlight"></span></dd>
            </div>
            </ng-container>
            </dl>

            <h3>Present Location</h3>
            <dl *ngIf="source?.repositories == null">
                <dd></dd>
                <dt>Institution </dt>
                <dd [innerHTML]="trim(source?.repository?.institution?.['#text']) | highlight:highlight | markdown"></dd>
                <div *ngIf="source?.repository?.department?.['#text']">
                    <dt>Department</dt>
                    <dd [innerHTML]="trim(source.repository.department['#text']) | highlight:highlight | markdown"></dd>
                </div>
                <div *ngIf="source?.repository?.collection?.['#text']">
                    <dt>Collection</dt>
                    <dd [innerHTML]="trim(source.repository.collection['#text']) | highlight:highlight | markdown"></dd>
                </div>
                <div *ngIf="source?.repository?.repositoryid?.['@label']">
                    <dt>{{ source.repository.repositoryid['@label'] }}</dt>
                    <dd [innerHTML]="trim(source.repository.repositoryid['#text']) | highlight:highlight | markdown"></dd>
                </div>
                <div *ngIf="source?.repository?.repositoryid?.[0]?.['@label']">
                    <dt>{{ source.repository.repositoryid[0]['@label'] }}</dt>
                    <dd [innerHTML]="trim(source.repository.repositoryid[0]['#text']) | highlight:highlight | markdown"></dd>
                </div>
                <div *ngIf="source?.repository?.repositoryid?.[1]?.['@label']">
                    <dt>{{ source.repository.repositoryid[1]['@label'] }}</dt>
                    <dd [innerHTML]="trim(source.repository.repositoryid[1]['#text']) | highlight:highlight | markdown"></dd>
                </div>

                <div>
                    <dt>Contact Information</dt>
                    <dd>See <a href="/staticpage/archiveataglance?p=contributingcollections">Contributing Collections</a> under About the Archive</dd>

                </div>

            </dl>


            <!-- A copy divided between several collections. -->
            <ng-container *ngIf="source?.repositories">
            <dl *ngFor="let r of getRepositories(); let i = index; trackBy: trackByIndex">
                <dd></dd>
                <dt>Institution </dt>
                <dd [innerHTML]="trim(r?.institution?.['#text']) | highlight:highlight | markdown"></dd>
                <div *ngIf="r?.department?.['#text']">
                    <dt>Department</dt>
                    <dd [innerHTML]="trim(r.department['#text']) | highlight:highlight | markdown"></dd>
                </div>
                <div *ngIf="r?.collection?.['#text']">
                    <dt>Collection</dt>
                    <dd [innerHTML]="trim(r.collection['#text']) | highlight:highlight | markdown"></dd>
                </div>
                <div *ngIf="r?.repositoryid?.['@label']">
                    <dt>{{ r.repositoryid['@label'] }}</dt>
                    <dd [innerHTML]="trim(r.repositoryid['#text']) | highlight:highlight | markdown"></dd>
                </div>
                <div *ngIf="r?.repositoryid?.[0]?.['@label']">
                    <dt>{{ r.repositoryid[0]['@label'] }}</dt>
                    <dd [innerHTML]="trim(r.repositoryid[0]['#text']) | highlight:highlight | markdown"></dd>
                </div>
                <div *ngIf="r?.repositoryid?.[1]?.['@label']">
                    <dt>{{ r.repositoryid[1]['@label'] }}</dt>
                    <dd [innerHTML]="trim(r.repositoryid[1]['#text']) | highlight:highlight | markdown"></dd>
                </div>

                <div>
                    <dt>Contact Information</dt>
                    <dd>See <a href="/staticpage/archiveataglance?p=contributingcollections">Contributing Collections</a> under About the Archive</dd>

                </div>

                <div *ngIf="i < source.repositories.repository?.length - 1" style="border-bottom:1px solid #f1f1f1; padding-top:14px"></div>

            </dl>
            </ng-container>


        </div>
    </div>
  `
})
export class CopyInformationComponent {
  @Input() copy: any;
  @Input() object: any;
  @Input() highlight?: string;

  /** The record the information is read from: see getSource(). */
  get source(): any {
    return this.getSource();
  }

  getHeader(): any {
    if (this.copy) {
      if (this.copy.virtual) {
        return this.object?.header;
      } else {
        return this.copy.header;
      }
    }
    return undefined;
  }

  /** A virtual group has no record of its own: each of its objects has one. */
  getSource(): any {
    if (this.copy) {
      if (this.copy.virtual) {
        return this.object?.source;
      } else {
        return this.copy.source;
      }
    }
    return undefined;
  }

  /**
   * The people named as originators, always as a list. A record without any
   * still gives one (empty) entry, as it always has.
   */
  getOrigination(): any[] {
    const source = this.getSource();
    const origination = typeof source !== 'undefined' ? source?.objdescid?.origination : '';
    if (Array.isArray(origination)) {
      return origination;
    }
    // The same array for the same record, so the row is not rebuilt on every check.
    if (this.singleOrigination[0] !== origination) {
      this.singleOrigination = [origination];
    }
    return this.singleOrigination;
  }

  private singleOrigination: any[] = [''];

  getOriginationRole(role: any): string | undefined {
    if (role) {
      if (role.join) {
        const roleText: string[] = [];
        role.forEach((r: any) => {
          roleText.push(r['#text']);
        });
        return roleText.join(' ');
      } else {
        return role['#text'];
      }
    }
    return undefined;
  }

  /** The collections of a divided copy (source.repositories.repository). */
  getRepositories(): any[] {
    const repository = this.getSource()?.repositories?.repository;
    if (Array.isArray(repository)) {
      return repository;
    }
    return repository && typeof repository === 'object' ? Object.values(repository) : [];
  }

  trim(text: any): any {
    return typeof text === 'string' ? text.trim() : text;
  }

  trackByIndex(index: number): number {
    return index;
  }
}
