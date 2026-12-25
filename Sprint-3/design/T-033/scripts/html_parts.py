"""Reusable markup in the planner boards' existing style (T-003 / T-003b patterns). T-033."""

INFO_SVG = ('<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" '
            'stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" style="flex: none; margin-top: 1px">'
            '<circle cx="12" cy="12" r="9"></circle><line x1="12" y1="16" x2="12" y2="12"></line>'
            '<line x1="12" y1="8" x2="12.01" y2="8"></line></svg>')
PAUSE_SVG = ('<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" '
             'stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" style="flex: none; margin-top: 1px">'
             '<circle cx="12" cy="12" r="9"></circle><line x1="10" y1="15" x2="10" y2="9"></line>'
             '<line x1="14" y1="15" x2="14" y2="9"></line></svg>')
ALERT_SVG = ('<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" '
             'stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" style="flex: none; margin-top: 1px">'
             '<path d="M10.3 3.9 1.8 18a2 2 0 0 0 1.7 3h17a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0z"></path>'
             '<line x1="12" y1="9" x2="12" y2="13"></line><line x1="12" y1="17" x2="12.01" y2="17"></line></svg>')
CLOCK_SVG = ('<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" '
             'stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" style="flex: none; margin-top: 1px">'
             '<circle cx="12" cy="12" r="9"></circle><polyline points="12 7 12 12 15 14"></polyline></svg>')

BTN_OUTLINE = ('<button type="button" style="min-height: 44px; box-sizing: border-box; display: inline-flex; '
               'align-items: center; justify-content: center; gap: 8px; padding: 0 16px; border-radius: 10px; '
               'font-family: inherit; font-size: 14px; line-height: 20px; font-weight: 600; text-decoration: none; '
               'background: #FFFFFF; color: #17211F; border: 1px solid #8A938F">{label}</button>')
BTN_GHOST = ('<button type="button" style="min-height: 44px; box-sizing: border-box; display: inline-flex; '
             'align-items: center; justify-content: center; gap: 8px; padding: 0 16px; border-radius: 10px; '
             'font-family: inherit; font-size: 14px; line-height: 20px; font-weight: 600; text-decoration: none; '
             'background: transparent; color: #0B5550; border: 1px solid transparent">{label}</button>')

TONES = {
    "warn": "background: #FDF1E0; color: #8A520C",
    "neutral": "background: #F1EFEA; color: #17211F",
}


def buttons(*btns):
    if not btns:
        return ""
    return '<div style="display: flex; flex-wrap: wrap; gap: 8px; margin-top: 4px">' + "".join(btns) + "</div>"


def banner(lead, rest="", tone="warn", svg=INFO_SVG, btns=""):
    body = '<strong style="font-weight: 600">%s</strong>' % lead
    if rest:
        body += ' <span style="color: #17211F">%s</span>' % rest
    return ('<div role="status" style="display: flex; gap: 12px; align-items: flex-start; %s; border-radius: 10px; '
            'padding: 12px 16px; font-size: 14px; line-height: 20px">%s<div style="display: flex; flex-direction: '
            'column; gap: 4px; min-width: 0"><span>%s</span>%s</div></div>') % (TONES[tone], svg, body, btns)


def spec_label(text):
    return ('<p data-spec="1" style="margin: 0; font-size: 12px; line-height: 16px; font-weight: 500; '
            'color: #0B5550">%s</p>') % text


def spec_tag(text):
    return ('<p data-spec="1" style="margin: 0; align-self: flex-start; padding: 2px 8px; border: 1px dashed #8A938F; '
            'border-radius: 6px; font-size: 12px; line-height: 16px; font-weight: 500; color: #56625E">%s</p>') % text


def panel(label, title, body, when):
    return ('<section style="min-width: 0; display: flex; flex-direction: column; gap: 12px"><div data-spec="1" '
            'style="display: flex; flex-direction: column; gap: 4px"><p style="margin: 0; font-size: 12px; '
            'line-height: 16px; font-weight: 500; color: #0B5550">%s</p><h3 style="margin: 0; font-size: 18px; '
            'line-height: 26px; font-weight: 600">%s</h3></div><div style="background: #FFFFFF; border: 1px solid '
            '#D9D4CA; border-radius: 16px; padding: 16px; display: flex; flex-direction: column; gap: 12px">%s</div>'
            '<p data-spec="1" style="margin: 0; font-size: 14px; line-height: 20px; color: #56625E"><strong '
            'style="font-weight: 600; color: #17211F">When:</strong> %s</p></section>') % (label, title, body, when)


def user_bubble(text):
    return ('<p style="margin: 0; align-self: flex-end; max-width: 85%%; background: #E6F2F0; padding: 12px 16px; '
            'border-radius: 16px 16px 4px 16px; font-size: 14px; line-height: 20px; ">%s</p>') % text


def notice_bubble(text, svg=INFO_SVG):
    """A change-turn notice in the chat log: amber, icon + words (status not by colour alone)."""
    return ('<div role="status" style="max-width: 92%%; display: flex; gap: 8px; align-items: flex-start; '
            'background: #FDF1E0; color: #8A520C; border-radius: 16px 16px 16px 4px; padding: 12px 16px">%s'
            '<p style="margin: 0; font-size: 14px; line-height: 20px; color: #17211F">%s</p></div>') % (svg, text)


def chip(text, tone="neutral"):
    styles = {
        "neutral": "background: #F1EFEA; color: #17211F",
        "selected": "background: #E6F2F0; color: #0B5550",
    }
    return ('<span style="display: inline-flex; align-items: center; gap: 4px; padding: 4px 8px; border-radius: 999px; '
            '%s; font-size: 12px; line-height: 16px; font-weight: 500; white-space: nowrap">%s</span>') % (styles[tone], text)
