/**
 * 依赖输入：当前打开的浮层目标（letter / coffee / business:<id>）与关闭回调。
 * 目标输出：按需懒加载的 3D 办公室模态浮层集合（委托信、咖啡机彩蛋、业务简介卡）。
 * 任务边界：仅在用户点击 3D 交互物后由 story.tsx 懒加载，不进入 /office 首屏包。
 */
import { BusinessCard } from '#/components/story-hud/business-link.tsx';
import { CoffeeMachine } from '#/components/story-hud/coffee-machine.tsx';
import { LetterBody } from '#/components/story-hud/letter-body.tsx';
import { StoryDialog } from '#/components/story-hud/story-dialog.tsx';
import { businessForInteractId } from '#/lib/businesses.ts';
import type { Locale } from '#/lib/locale.ts';
import { text } from './office-text.ts';
import { trackOffice } from './story-analytics.ts';

export type DialogTarget = 'letter' | 'coffee' | `business:${string}`;

export default function StoryDialogs(props: {
  target: DialogTarget | null;
  locale?: Locale;
  onClose: () => void;
}) {
  if (props.target === 'letter') {
    return (
      <StoryDialog
        id="story-letter"
        tone="paper"
        title={text.letterTitle}
        locale={props.locale}
        onClose={props.onClose}
      >
        <LetterBody body={text.letter} />
      </StoryDialog>
    );
  }
  if (props.target === 'coffee') {
    return (
      <StoryDialog
        id="story-coffee"
        kicker={text.coffeeKicker}
        title={text.coffeeTitle}
        locale={props.locale}
        onClose={props.onClose}
      >
        <CoffeeMachine
          pourLabel={text.coffeePour}
          lines={text.coffeeLines}
          countLabel={(cups) =>
            `${text.coffeeCountPrefix} ${cups} ${text.coffeeCountSuffix}`
          }
          onPour={(cups) => trackOffice('office_coffee_poured', { cups })}
        />
      </StoryDialog>
    );
  }
  const business = props.target
    ? businessForInteractId(props.target.slice('business:'.length))
    : undefined;
  if (!business) return null;
  return (
    <StoryDialog
      id="story-business"
      title={business.name}
      locale={props.locale}
      onClose={props.onClose}
    >
      <BusinessCard
        name={business.name}
        description={business.description}
        url={business.url}
        linkLabel={text.businessGo}
        locale={props.locale}
      />
    </StoryDialog>
  );
}
